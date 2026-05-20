import os

BASE_DIR = os.path.abspath(os.path.dirname(__file__))

SQLALCHEMY_DATABASE_URI = f"sqlite:///{os.path.join(BASE_DIR, 'instance', 'cpq.db')}"
SQLALCHEMY_TRACK_MODIFICATIONS = False
SECRET_KEY = "cpq-bill-designer-dev-key-2026"

# 当前硬编码用户（本地开发无登录）
CURRENT_USER_ID = "zhangxm"
CURRENT_USER_NAME = "张小明"
