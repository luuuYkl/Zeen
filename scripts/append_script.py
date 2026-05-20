with open('scripts/extracted_script.txt', 'r', encoding='utf-8') as f:
    script = f.read()

func = 'function getStreamSubtitle(key: string): string {\n'
func += '  if (key === "tomorrow") return "即将到来";\n'
func += '  if (key === "this-week") return "本周内";\n'
func += '  if (key === "future") return "更远";\n'
func += '  return "";\n}\n\n'

script = script.replace('onMounted(async () => {', func + 'onMounted(async () => {')

with open('src/pages/Plan/PlanTasksPage.vue', 'a', encoding='utf-8') as f:
    f.write('\n<script setup lang="ts">')
    f.write(script)
    f.write('</script>\n')

print('Appended script')
