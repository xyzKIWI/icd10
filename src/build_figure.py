#!/usr/bin/env python3
"""把 design/zones_{front,back}.json 的多邊形寫進 template.html 兩個 SVG。
側別映射:front 影像左=病人右(R→right);back 為背面,影像左=病人左(R→left,反轉)。"""
import json, math, re
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
TPL = ROOT/"src"/"template.html"

NAME = {"head":"頭部","neck":"前頸","neck_back":"後頸","chest":"胸部","abdomen":"腹部","hip":"髖部","pelvis":"骨盆",
 "shoulder":"肩部","upper_arm":"上臂","elbow":"肘部","forearm":"前臂","wrist":"手腕","hand":"手部",
 "thigh":"大腿","knee":"膝部","lower_leg":"小腿","ankle":"腳踝","foot":"足部","heel":"腳跟",
 "face":"臉部","ear":"耳",
 "occiput":"後腦/枕部","upper_back":"上背/胸背","lower_back":"下背/腰","buttock":"臀部",
 "scapula":"肩胛","achilles":"跟腱"}
# 影像 R/L → 解剖 data-side
SIDEMAP = {"front":{"R":"right","L":"left","":""}, "back":{"R":"left","L":"right","":""}}

# 「軀幹細分」才出現的小區塊(疊在大區塊上)：(部位, 解剖側別, 全名, 圖上字, 字的位置, 多邊形)
# 中線 x=384.5、肚臍 y=510(front)；股溝中線 x=320(back)
def oval(cx,cy,rx,ry):
    return [(round(cx+rx*math.cos(k*math.pi/8),1),round(cy+ry*math.sin(k*math.pi/8),1)) for k in range(16)]
FINE = {
 "front":[
  ("breast","right","右乳房","右乳",(341,384),oval(341,380,31,27)),
  ("breast","left","左乳房","左乳",(428,384),oval(428,380,31,27)),
  ("abd_ruq","","右上腹","右上",(335,484),[(313.8,454.4),(384.5,454.4),(384.5,505),(307.7,505)]),
  ("abd_luq","","左上腹","左上",(434,484),[(384.5,454.4),(457.8,454.4),(464.3,505),(384.5,505)]),
  ("abd_rlq","","右下腹","右下",(333,534),[(307.7,505),(384.5,505),(384.5,552),(302.1,551.1)]),
  ("abd_llq","","左下腹","左下",(437,534),[(384.5,505),(464.3,505),(470.6,552.8),(384.5,552)]),
  ("abd_epi","","上腹部","上腹",(384.5,474),[(356,454.4),(413,454.4),(406,484),(363,484)]),
  ("abd_peri","","臍周","臍周",(384.5,515),oval(384.5,510,24,20)),
  ("genital_m","","男性生殖器","男",(371,602),[(350,583),(384.5,583),(384.5,624),(368,614)]),
  ("genital_f","","女性生殖器","女",(398,602),[(384.5,583),(419,583),(401,614),(384.5,624)]),
 ],
 "back":[("anus","","肛門","肛門",(320,609),oval(320,604,19,16))],
}
def fine(name):
    out=[]
    for part,side,title,label,(lx,ly),pts in FINE[name]:
        p=" ".join(f"{x},{y}" for x,y in pts)
        out.append(f'          <polygon class="zone fine" data-part="{part}" data-side="{side}" points="{p}"><title>{title}</title></polygon>')
        out.append(f'          <text class="fine" x="{lx}" y="{ly}">{label}</text>')
    return "\n".join(out)

def polys(name):
    sm = SIDEMAP[name]
    out=[]
    for z in json.load(open(ROOT/"design"/f"zones_{name}.json")):
        side = sm[z["side"]]
        pts = " ".join(f"{x},{y}" for x,y in z["points"])
        pre = {"right":"右","left":"左"}.get(side,"")
        title = pre + (z.get("name") or NAME.get(z["part"], z["part"]))   # 自訂名稱優先(臉部/耳/骨盆/足跟)
        out.append(f'          <polygon class="zone" data-part="{z["part"]}" '
                   f'data-side="{side}" points="{pts}"><title>{title}</title></polygon>')
    return "\n".join(out)

html = TPL.read_text(encoding="utf-8")
for name,aria in [("front","Body front"),("back","Body back")]:
    # 抓該 SVG 的 <image ...></image> ... </svg>,替換中間多邊形
    pat = re.compile(r'(aria-label="'+aria+r'">\s*<image[^>]*></image>\n)(.*?)(\s*</svg>)', re.S)
    html = pat.sub(lambda m: m.group(1)+polys(name)+"\n"+fine(name)+"\n        </svg>", html, count=1)
TPL.write_text(html, encoding="utf-8")
print("polygons 已寫入 template.html")
