import re

content = open('src/pages/Plan/PlanTasksPage.vue', 'r', encoding='utf-8-sig').read()
script_match = re.search(r'<script setup lang="ts">(.*?)</script>', content, re.DOTALL)
if script_match:
    with open('scripts/extracted_script.txt', 'w', encoding='utf-8') as f:
        f.write(script_match.group(1))
    print('Script extracted, length:', len(script_match.group(1)))
else:
    print('Script not found')
