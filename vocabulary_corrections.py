"""Reviewed fixes for the published listening vocabulary.

Each source-specific fix uses the old term as its key, so regenerating the book
keeps the IDs already stored in learners' tasks and progress.
"""

SOURCE_FIXES = {
    "租房与住宿": {
        "east south/ north": ("east", "东；东方"),
        "maximum rent": "最高租金",
        "red/white meat": ("red meat", "红肉"),
    },
    "旅游与出行": {
        "old ruins": "古老遗址",
        "booklet leaflet": ("booklet", "小册子"),
        "first-aid": ("first-aid kit", "急救箱；急救包"),
        "sun cream/ total block": ("sun cream", "防晒霜"),
    },
    "工作与求职": {
        "industry": "行业；工业",
        "mining industry": "采矿业",
        "fishing industry": "渔业",
        "agriculture": "农业",
        "cleaner": "清洁工",
        "customer/client": "顾客；客户",
    },
    "休闲与活动": {
        # The source has “annual/joining fee 年费/入会费”; annual alone is an adjective.
        "annual": "每年的；一年一度的",
        "live": ("live music", "现场音乐"),
        "town main hall": ("town hall", "市政厅"),
        "auditorium entrance": "礼堂入口",
        "foyer": "门厅；大厅",
        "magic /trick": ("magic trick", "魔术把戏"),
        "cooking": "烹饪",
        "private college dining room": ("private dining room", "私人餐厅"),
        "low income": "低收入",
        "mixed long table": ("long table", "长桌"),
        "leather suitable shoes": ("leather shoes", "皮鞋"),
        "men’s": ("men’s fitting room", "男试衣间"),
        "vegetable burger 1": ("vegetable burger", "蔬菜汉堡"),
        "peak": ("peak hours", "高峰时段"),
        "fitness centre room/ club = gym": ("fitness centre", "健身中心"),
        "feed animals": "喂动物",
    },
    "银行与金融": {
        "annual fee": "年费",
        "foreign currency": "外币",
        "transfer account": "转账账户",
    },
    "图书馆": {"in circulation": "流通中；可供借阅"},
    "博物馆": {"interactive area": "互动区域"},
    "餐饮": {
        "greek french restaurant": ("Greek restaurant", "希腊餐厅"),
        "white meat": "白肉",
        "dessert": "甜点；餐后甜食",
        "snack": "零食；小吃",
        "catering": "餐饮服务",
    },
    "医疗与健康": {"have a stuffed": ("have a stuffed nose", "鼻塞")},
    "Part 2 旅游题干": {"plus": "加；另外；优点"},
    "Part 2 工作机构": {"totally": "完全地；彻底地"},
    "Part 2 生活服务": {"cot": "婴儿床；简易折叠床", "funding": "资金；拨款"},
    "Part 2 休闲场所": {
        "medal": "奖牌；奖章",
        "relay": "接力赛；转播",
        "stadium": "体育场",
    },
    "学术场景": {
        "article": "文章",
        "orientation week": "新生迎新周",
        "beginners advanced": ("beginners", "初学者"),
        "keep eye-contact with audience": (
            "keep eye contact with the audience", "与观众保持目光接触"
        ),
        "time checking": "查看时间",
        "read scripts": "阅读讲稿",
        "flat voice": "平淡的语调",
        "full-time/part-time course": ("full-time course", "全日制课程"),
    },
    "动植物": {
        "thin": "薄的；细的",
        "self-dissolving": "可自行溶解的",
        "maturity": "成熟；成熟期",
        "grey": "灰色的",
        "land movement": "地表移动",
        "hot": "炎热的",
        "industry of commodity": ("commodity industry", "大宗商品行业"),
        "fishing": "捕鱼；钓鱼",
        "seaweeds": "海藻",
        "dye for clothes": "衣物染料",
        "cure plague": ("cure the plague", "治愈鼠疫"),
        "reduce": "减少；降低",
    },
    "企业与管理": {
        "workers employees workforce/ applicants": ("workers", "工人；劳动者"),
        "parent company": "母公司",
        "circumstances condition": ("circumstances", "情况；环境"),
        "increase rise grow strengthen": ("increase", "增加；增长"),
        "decrease shrink/deduce": ("decrease", "减少；下降"),
        "create set up/form": ("create", "创造；创建"),
        "a host of a number of a lot of/amounts of": ("a host of", "许多；大量"),
        "economy": "经济；经济体",
        "consult": "咨询；请教",
        "intend": "打算；意图",
        "risk": "风险；冒险",
        "principle": "原则；原理",
        "visible": "可见的",
        "impose": "强加；施行",
        "estimate": "估计；估价",
    },
    "环境": {
        "scare": ("scarce", "稀少的；缺乏的"),
        "season": "季节；给……调味；使木材风干",
    },
    "文化": {"ignorance": "无知；不了解"},
    "Chapter 2 · 生存必杀": {
        "coach": "长途客车",
        "weeks": ("6 weeks", "六周"),
    },
    "Chapter 3 · 事无巨细": {"alarming": "令人担忧的；令人惊恐的"},
    "Chapter 4 · 地北天南": {"rest room": "洗手间；卫生间"},
    "Chapter 5 · 学术不羁": {"damages": "损害赔偿金"},
    "Chapter 6 · 动物世界": {
        "shellfish": "贝类和甲壳类水生动物",
        "grey": "灰色的",
        "conservation": "保护；保存",
        "stems": "茎；梗",
    },
    "Chapter 8 · 心有灵犀": {
        "grades": "成绩；等级；年级",
        "hurry up": "快点；赶快",
        "mission statement": "宗旨声明；使命宣言",
    },
    "Chapter 9 · 商管并进": {"mould": "模具；霉菌", "teamwork": "团队合作"},
    "Chapter 10 · 科学达人": {"plastic": "塑料；塑料的"},
    "Chapter 11 · 新题补丁": {"images": "图像；形象", "wool": "羊毛"},
    "Chapter 12 · 新题补丁": {"genetic information": "遗传信息"},
    "Chapter 13 · 新题补丁": {"dangerous": "危险的"},
    "Chapter 14 · 查漏补缺": {
        "resistant": "有抵抗力的；耐受的",
        "conservation": "保护；保存",
        "flavor": "风味；味道；给……调味",
    },
    "Chapter 15 · 稳固推进": {
        "orderform": ("order form", "订货单"),
        "shellfish": "贝类和甲壳类水生动物",
        "thseptember9": ("30th September", "9月30日"),
    },
}

TERM_FIXES = {
    "annual": {"每年的": "每年的；一年一度的"},
    "genetic": {"天赋的": "基因的；遗传的"},
}


def correct_vocabulary_entry(entry: dict[str, str]) -> None:
    key = entry["term"].casefold()
    fix = SOURCE_FIXES.get(entry["source"], {}).get(key)
    if isinstance(fix, tuple):
        entry["term"], entry["meaning"] = fix
    elif fix is not None:
        entry["meaning"] = fix
    else:
        entry["meaning"] = TERM_FIXES.get(key, {}).get(entry["meaning"], entry["meaning"])

    if entry["source"] == "企业与管理":
        entry["meaning"] = entry["meaning"].split("=", 1)[0]
    entry["meaning"] = entry["meaning"].strip(" ,，。；;")
