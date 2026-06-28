import os
import re

schema_dir = r"d:\vaman\crop_mangement\cropmangement\backend\app\schemas"

# The exact regex block to match and remove
block_pattern = re.compile(
    r'\s+@field_validator\("mobile_number", mode="before"\)\s+'
    r'@classmethod\s+'
    r'def validate_mobile\(cls, v: Optional\[str\]\) -> Optional\[str\]:\s+'
    r'if v is None or str\(v\)\.strip\(\) in \("", "N/A"\):\s+'
    r'return v\s+'
    r'try:\s+'
    r'import phonenumbers\s+'
    r'parsed = phonenumbers\.parse\(str\(v\), None\)\s+'
    r'if not phonenumbers\.is_valid_number\(parsed\):\s+'
    r'raise ValueError\("Invalid international mobile number format"\)\s+'
    r'return phonenumbers\.format_number\(parsed, phonenumbers\.PhoneNumberFormat\.E164\)\s+'
    r'except Exception:\s+'
    r'raise ValueError\("Invalid international mobile number format"\)',
    re.MULTILINE
)

files_changed = 0
for file_name in os.listdir(schema_dir):
    if not file_name.endswith('.py'):
        continue
    
    file_path = os.path.join(schema_dir, file_name)
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()
        
    if "def validate_mobile" in content:
        new_content = block_pattern.sub('', content)
        if new_content != content:
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(new_content)
            files_changed += 1
            print(f"Patched {file_name}")

print(f"Removed validation from {files_changed} files.")
