import re

# Read extracted script
with open('scripts/extracted_script.txt', 'r', encoding='utf-8') as f:
    script = f.read()

# Add getStreamSubtitle before onMounted
extra_func = '''function getStreamSubtitle(key: string): string {
  if (key === "tomorrow") return "即将到来";
  if (key === "this-week") return "本周内";
  if (key === "future") return "更远";
  return "";
}

'''

# Insert before onMounted
script = script.replace('onMounted(async () => {', extra_func + 'onMounted(async () => {')

# Read the current file (which already has template)
with open('src/pages/Plan/PlanTasksPage.vue', 'r', encoding='utf-8') as f:
    current = f.read()

# Append script
output = current + '\n<script setup lang="ts">' + script + '</script>\n'

with open('src/pages/Plan/PlanTasksPage.vue', 'w', encoding='utf-8') as f:
    f.write(output)

print('Script appended. Current file size:', len(output))
