"""torchvision 替身：本机 torchvision 0.26 和 torch 2.7.1 不匹配，一导入就崩。
RVM 只用到 torchvision 的 MobileNetV3 / InvertedResidualConfig / normalize，这里按 torchvision 的结构重写一份，
参数名和官方完全一致，所以 RVM 的权重能原样加载。resnet 只给个空壳让 import 通过（我们不用 resnet50 版本）。
"""
import sys
import types
from functools import partial

import torch
from torch import nn


def _make_divisible(v: float, divisor: int, min_value=None) -> int:
    if min_value is None:
        min_value = divisor
    new_v = max(min_value, int(v + divisor / 2) // divisor * divisor)
    if new_v < 0.9 * v:
        new_v += divisor
    return new_v


class Conv2dNormActivation(nn.Sequential):
    def __init__(self, cin, cout, kernel_size=3, stride=1, groups=1, activation_layer=nn.ReLU, dilation=1):
        padding = (kernel_size - 1) // 2 * dilation
        layers = [nn.Conv2d(cin, cout, kernel_size, stride, padding, dilation=dilation, groups=groups, bias=False),
                  nn.BatchNorm2d(cout, eps=0.001, momentum=0.01)]
        if activation_layer is not None:
            layers.append(activation_layer(inplace=True))
        super().__init__(*layers)


class SqueezeExcitation(nn.Module):
    def __init__(self, cin, csq):
        super().__init__()
        self.avgpool = nn.AdaptiveAvgPool2d(1)
        self.fc1 = nn.Conv2d(cin, csq, 1)
        self.fc2 = nn.Conv2d(csq, cin, 1)
        self.activation = nn.ReLU()
        self.scale_activation = nn.Hardsigmoid()

    def forward(self, x):
        s = self.scale_activation(self.fc2(self.activation(self.fc1(self.avgpool(x)))))
        return s * x


class InvertedResidualConfig:
    def __init__(self, input_channels, kernel, expanded_channels, out_channels, use_se, activation, stride, dilation, width_mult):
        self.input_channels = _make_divisible(input_channels * width_mult, 8)
        self.kernel = kernel
        self.expanded_channels = _make_divisible(expanded_channels * width_mult, 8)
        self.out_channels = _make_divisible(out_channels * width_mult, 8)
        self.use_se = use_se
        self.use_hs = activation == "HS"
        self.stride = stride
        self.dilation = dilation


class InvertedResidual(nn.Module):
    def __init__(self, cnf: InvertedResidualConfig):
        super().__init__()
        self.use_res_connect = cnf.stride == 1 and cnf.input_channels == cnf.out_channels
        act = nn.Hardswish if cnf.use_hs else nn.ReLU
        layers = []
        if cnf.expanded_channels != cnf.input_channels:
            layers.append(Conv2dNormActivation(cnf.input_channels, cnf.expanded_channels, 1, activation_layer=act))
        stride = 1 if cnf.dilation > 1 else cnf.stride
        layers.append(Conv2dNormActivation(cnf.expanded_channels, cnf.expanded_channels, cnf.kernel, stride,
                                           groups=cnf.expanded_channels, activation_layer=act, dilation=cnf.dilation))
        if cnf.use_se:
            layers.append(SqueezeExcitation(cnf.expanded_channels, _make_divisible(cnf.expanded_channels // 4, 8)))
        layers.append(Conv2dNormActivation(cnf.expanded_channels, cnf.out_channels, 1, activation_layer=None))
        self.block = nn.Sequential(*layers)

    def forward(self, x):
        y = self.block(x)
        return y + x if self.use_res_connect else y


class MobileNetV3(nn.Module):
    def __init__(self, inverted_residual_setting, last_channel, num_classes=1000, **_):
        super().__init__()
        first = inverted_residual_setting[0].input_channels
        layers = [Conv2dNormActivation(3, first, 3, 2, activation_layer=nn.Hardswish)]
        layers += [InvertedResidual(c) for c in inverted_residual_setting]
        lin = inverted_residual_setting[-1].out_channels
        layers.append(Conv2dNormActivation(lin, 6 * lin, 1, activation_layer=nn.Hardswish))
        self.features = nn.Sequential(*layers)
        self.avgpool = nn.AdaptiveAvgPool2d(1)
        self.classifier = nn.Sequential(nn.Linear(6 * lin, last_channel), nn.Hardswish(inplace=True), nn.Dropout(0.2), nn.Linear(last_channel, num_classes))


def normalize(x, mean, std, inplace=False):
    m = torch.as_tensor(mean, dtype=x.dtype, device=x.device).view(-1, 1, 1)
    s = torch.as_tensor(std, dtype=x.dtype, device=x.device).view(-1, 1, 1)
    return (x - m) / s


def install():
    """把替身注册成 torchvision，必须在 import RVM 之前调用。"""
    tv = types.ModuleType("torchvision")
    models = types.ModuleType("torchvision.models")
    mnv3 = types.ModuleType("torchvision.models.mobilenetv3")
    mnv3.MobileNetV3, mnv3.InvertedResidualConfig = MobileNetV3, InvertedResidualConfig
    resnet = types.ModuleType("torchvision.models.resnet")
    resnet.ResNet, resnet.Bottleneck = type("ResNet", (nn.Module,), {}), type("Bottleneck", (nn.Module,), {})
    transforms = types.ModuleType("torchvision.transforms")
    functional = types.ModuleType("torchvision.transforms.functional")
    functional.normalize = normalize
    tv.models, models.mobilenetv3, models.resnet, tv.transforms, transforms.functional = models, mnv3, resnet, transforms, functional
    sys.modules.update({"torchvision": tv, "torchvision.models": models, "torchvision.models.mobilenetv3": mnv3,
                        "torchvision.models.resnet": resnet, "torchvision.transforms": transforms,
                        "torchvision.transforms.functional": functional})


_ = partial  # 保留 import，方便以后扩展
