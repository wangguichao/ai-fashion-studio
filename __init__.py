# -*- coding: utf-8 -*-
"""
ComfyUI 自定义节点入口：电商服装生图参考 (Pose + Costume + Portrait)
将本仓库克隆至 ComfyUI/custom_nodes/ai-fashion-studio 即可直接在 ComfyUI 内使用。
"""

from .comfyui_plugin import (
    NODE_CLASS_MAPPINGS,
    NODE_DISPLAY_NAME_MAPPINGS,
    register_routes,
)

WEB_DIRECTORY = "./comfyui_plugin/web"

register_routes()

__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]
