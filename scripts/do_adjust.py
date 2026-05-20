import re

with open("src/pages/Plan/PlanTasksPage.vue", "r", encoding="utf-8") as f:
    content = f.read()

# 1. Add overdueGroup computed property after todayGroup
old_today = "const todayGroup = computed(() => filteredGroups.value.find(g => g.key === \"today\") || null);\nconst upcomingGroups = computed(() => filteredGroups.value.filter(g => [\"overdue\", \"tomorrow\", \"this-week\", \"future\"].includes(g.key)));"
new_today = "const todayGroup = computed(() => filteredGroups.value.find(g => g.key === \"today\") || null);\nconst overdueGroup = computed(() => filteredGroups.value.find(g => g.key === \"overdue\") || null);\nconst upcomingGroups = computed(() => filteredGroups.value.filter(g => [\"tomorrow\", \"this-week\", \"future\"].includes(g.key)));"
content = content.replace(old_today, new_today)

# 2. Replace today-section template to include overdue group
old_section = """      <section class="today-section">
        <header class="section-header">
          <div class="section-title-wrap">
            <h2>今天</h2>
            <span v-if="todayGroup" class="section-count">{{ todayGroup.tasks.length }} 个任务</span>
          </div>
        </header>
        <div class="task-cards">"""

new_section = """      <section class="today-section">
        <header class="section-header">
          <div class="section-title-wrap">
            <h2>今天</h2>
            <span v-if="(todayGroup?.tasks.length || 0) + (overdueGroup?.tasks.length || 0) > 0" class="section-count">{{ (todayGroup?.tasks.length || 0) + (overdueGroup?.tasks.length || 0) }} 个任务</span>
          </div>
        </header>
        <div class="task-cards">
          <!-- Overdue tasks -->
          <template v-if="overdueGroup && overdueGroup.tasks.length > 0">
            <div class="task-subgroup">
              <h4 class="subgroup-title overdue">逾期</h4>
              <div class="subgroup-cards">
                <div v-for="task in overdueGroup.tasks" :key="task.isMerged ? 'm-'+task.repeat_group_id : task.id"
                  class="task-card overdue"
                  :class="[getPriorityClass(task), { completed: isTaskDone(task), editing: editingId === task.id }]">
                  <template v-if="editingId === task.id">
                    <div class="task-edit-wrap">
                      <input v-model="editForm.title" type="text" class="task-edit-input" placeholder="任务名称" />
                      <div class="task-edit-actions">
                        <button class="edit-btn save" @click="saveEdit">保存</button>
                        <button class="edit-btn cancel" @click="cancelEdit">取消</button>
                      </div>
                    </div>
                  </template>
                  <template v-else>
                    <div class="task-card-inner">
                      <div class="task-card-left">
                        <span class="task-priority-dot"></span>
                        <label class="task-checkbox-wrap">
                          <input type="checkbox" class="task-checkbox" :checked="isTaskDone(task)" @change="toggleTask(task)" />
                          <span class="task-checkmark"></span>
                        </label>
                      </div>
                      <div class="task-card-body">
                        <div class="task-card-top">
                          <h3 class="task-card-title">{{ task.title }}</h3>
                          <div class="task-card-actions">
                            <button class="task-menu-btn" @click="startEdit(task)" title="编辑">
                              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                                <path d="M7 2.5H2a.5.5 0 00-.5.5v9a.5.5 0 00.5.5h9a.5.5 0 00.5-.5V7" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
                                <path d="M11.5 1.5a1.06 1.06 0 00-1.5 0L6 5.5V7h1.5l4-4a1.06 1.06 0 000-1.5z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
                              </svg>
                            </button>
                            <button class="task-menu-btn delete" @click="deleteTask(task)" title="删除">
                              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                                <path d="M2 3.5h10M5 3.5V2a1 1 0 011-1h2a1 1 0 011 1v1.5M5.5 6.5v5M8.5 6.5v5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
                              </svg>
                            </button>
                          </div>
                        </div>
                        <p v-if="task.note" class="task-card-desc">{{ task.note }}</p>
                        <div class="task-card-footer">
                          <span v-if="task.isMerged" class="task-card-badge">
                            <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                              <path d="M6 2v8M2 6h8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                            </svg>
                            {{ task.repeat_type === "daily" ? "每日" : task.repeat_type === "weekly" ? "每周" : "每月" }}
                          </span>
                          <span v-if="task.isMerged" class="task-card-progress">{{ task.doneCount }}/{{ task.totalCount }}</span>
                        </div>
                      </div>
                    </div>
                  </template>
                </div>
              </div>
            </div>
          </template>
          <!-- Today tasks -->
          <template v-if="todayGroup && todayGroup.tasks.length > 0">
            <div class="task-subgroup" v-if="overdueGroup && overdueGroup.tasks.length > 0">
              <h4 class="subgroup-title">今天</h4>
            </div>"""

content = content.replace(old_section, new_section)

# 3. Replace the closing of today tasks empty state
old_empty = """          <div v-else class="empty-state">
            <svg class="empty-icon" width="40" height="40" viewBox="0 0 48 48" fill="none">
              <rect x="10" y="8" width="28" height="32" rx="3" stroke="currentColor" stroke-width="1.5"/>
              <path d="M16 18h16M16 26h12M16 34h8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            <p class="empty-title">今天没有任务</p>
            <p class="empty-hint">在上方添加你的第一个任务</p>
          </div>"""

new_empty = """          <div v-if="(!todayGroup || todayGroup.tasks.length === 0) && (!overdueGroup || overdueGroup.tasks.length === 0)" class="empty-state">
            <svg class="empty-icon" width="40" height="40" viewBox="0 0 48 48" fill="none">
              <rect x="10" y="8" width="28" height="32" rx="3" stroke="currentColor" stroke-width="1.5"/>
              <path d="M16 18h16M16 26h12M16 34h8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            <p class="empty-title">今天没有任务</p>
            <p class="empty-hint">在上方添加你的第一个任务</p>
          </div>"""

content = content.replace(old_empty, new_empty)

with open("src/pages/Plan/PlanTasksPage.vue", "w", encoding="utf-8") as f:
    f.write(content)

print("Done")
