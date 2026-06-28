import re

file_path = r'd:\vaman\crop_mangement\cropmangement\frontend\src\App.jsx'

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Replace React import to include Suspense and lazy
content = re.sub(r"import React from 'react';", "import React, { Suspense, lazy } from 'react';", content)

# Find all static imports matching components/pages
# Format: import ComponentName from './path/to/Component';
import_pattern = re.compile(r"import\s+([A-Z]\w+)\s+from\s+'(\./(?:pages|components)[^']+)'\s*;")

def replace_import(match):
    component_name = match.group(1)
    import_path = match.group(2)
    return f"const {component_name} = lazy(() => import('{import_path}'));"

content = import_pattern.sub(replace_import, content)

# Add Suspense wrapper around <Routes>
content = content.replace("<Routes>", '<Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#0a0a0a]"><div className="w-12 h-12 border-4 border-[#84cc16]/20 border-t-[#84cc16] rounded-full animate-spin"></div></div>}>\n      <Routes>')
content = content.replace("</Routes>", "</Routes>\n      </Suspense>")

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)
