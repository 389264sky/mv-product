# 查「代码被吞进行尾注释」：某行 // 后面的注释里出现像语句的东西（赋值、函数调用加分号、const/let）就列出来。
# 用法：../../.venv/bin/python -I tools/lint_comments.py   （在 mv-out/dongmian 下跑；列出的行人工看一眼，纯说明文字的可以忽略）
import re, glob
for f in sorted(glob.glob('*.js')):
    for i, l in enumerate(open(f, encoding='utf-8').read().split('\n'), 1):
        m = re.search(r'(?<![:\'"/])//(.*)$', l)
        if m and re.search(r'(\b(const|let)\s+\w+\s*=|\w\s*=\s*[^=>\s]|;\s*$|\w+\([^)]*\);)', m.group(1)) and not re.search(r'[一-鿿]\s*$', m.group(1)):
            print(f, i, m.group(1)[-100:])
