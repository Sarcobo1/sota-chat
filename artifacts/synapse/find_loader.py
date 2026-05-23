import os, re
for r, d, files in os.walk('src'):
    for f in files:
        if f.endswith(('.tsx', '.jsx', '.ts', '.js')):
            p = os.path.join(r, f)
            with open(p, 'r', encoding='utf-8', errors='ignore') as file:
                txt = file.read()
                if 'Loader2' in txt and not re.search(r'import\s+[\s\S]*?Loader2[\s\S]*?lucide', txt):
                    print(p)
