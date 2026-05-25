import re

with open('src/pages/Plan/PlanTasksPage.vue', 'r', encoding='utf-8') as f:
    content = f.read()

# Find the start of style section
style_start = content.find('<style scoped>')
if style_start == -1:
    print('Style section not found')
    exit(1)

prefix = content[:style_start]

new_style = '''<style scoped>
/* ═══════════════════════════════════════════
   Premium Daily Planning Workspace
   Inspired by Things3 · Linear · Apple
   ═══════════════════════════════════════════ */

/* ===== Design Tokens ===== */
:root {
  --surface-0: #F5F3EF;
  --surface-1: #EDEAE4;
  --surface-2: rgba(255, 255, 255, 0.55);
  --surface-3: rgba(255, 255, 255, 0.80);
  --text-primary: #1A1A2E;
  --text-secondary: #6B6B7B;
  --text-tertiary: #A0A0B0;
  --text-muted: #B8B8C4;
  --accent: #5B7FE6;
  --accent-soft: rgba(91, 127, 230, 0.08);
  --accent-hover: #4A6DD4;
  --success: #4CAF7A;
  --success-soft: rgba(76, 175, 122, 0.10);
  --warning: #D9903D;
  --error: #C95A64;
  --shadow-xs: 0 0.5px 1.5px rgba(0,0,0,0.03), 0 1px 3px rgba(0,0,0,0.02);
  --shadow-sm: 0 1px 3px rgba(0,0,0,0.04), 0 2px 8px rgba(0,0,0,0.03);
  --shadow-md: 0 4px 12px rgba(0,0,0,0.05), 0 1px 3px rgba(0,0,0,0.03);
  --shadow-lg: 0 8px 24px rgba(0,0,0,0.06), 0 2px 6px rgba(0,0,0,0.03);
  --radius-sm: 10px;
  --radius-md: 14px;
  --radius-lg: 18px;
  --radius-xl: 24px;
}

/* ===== Root Layout ===== */
.plan-flow-page {
  max-width: 720px;
  margin: 0 auto;
  padding: 56px 32px 96px;
  display: flex;
  flex-direction: column;
  gap: 48px;
  min-height: 100vh;
  background: linear-gradient(180deg, #F5F3EF 0%, #EDEAE4 40%, #E8E5DE 100%);
}

/* ===== Workspace Header ===== */
.workspace-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 32px;
  padding-bottom: 8px;
}
.plan-meta {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.plan-badge {
  align-self: flex-start;
  font-size: 11px;
  font-weight: 650;
  color: var(--accent);
  text-transform: uppercase;
  letter-spacing: 1.2px;
  background: var(--accent-soft);
  padding: 5px 14px;
  border-radius: 999px;
}
.plan-title {
  font-size: 28px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
  letter-spacing: -0.6px;
  line-height: 1.15;
}
.plan-desc {
  font-size: 14px;
  color: var(--text-secondary);
  margin: 0;
  line-height: 1.55;
  max-width: 420px;
}
.plan-meta-footer {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 4px;
}
.plan-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-tertiary);
  font-weight: 500;
}
.plan-meta-item svg {
  color: var(--text-muted);
  opacity: 0.7;
  flex-shrink: 0;
}

/* Mini Progress Ring */
.mini-progress {
  position: relative;
  width: 56px;
  height: 56px;
  flex-shrink: 0;
}
.mini-progress svg {
  width: 56px;
  height: 56px;
  transform: rotate(-90deg);
}
.mini-progress-bg {
  fill: none;
  stroke: rgba(0,0,0,0.04);
  stroke-width: 3.5;
  stroke-linecap: round;
}
.mini-progress-fill {
  fill: none;
  stroke: var(--accent);
  stroke-width: 3.5;
  stroke-linecap: round;
  transition: stroke-dasharray 1s cubic-bezier(0.25, 0.1, 0.25, 1);
}
.mini-progress-text {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: -0.3px;
}

/* ===== Progress Bar ===== */
.progress-track {
  height: 4px;
  background: rgba(0,0,0,0.04);
  border-radius: 999px;
  overflow: hidden;
  position: relative;
}
.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--accent), #7BA3F0);
  border-radius: 999px;
  transition: width 0.8s cubic-bezier(0.25, 0.1, 0.25, 1);
  position: relative;
}
.progress-fill::after {
  content: "";
  position: absolute;
  top: 0; right: 0; bottom: 0;
  width: 20px;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,0.4));
  border-radius: 0 999px 999px 0;
}
.progress-caption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-tertiary);
}

/* ===== Section Title ===== */
.section-title {
  font-size: 44px;
  font-weight: 800;
  color: var(--text-primary);
  margin: 0 0 24px 0;
  letter-spacing: -1.2px;
  line-height: 1;
}
.section-title-count {
  font-size: 17px;
  font-weight: 600;
  color: var(--text-muted);
  margin-left: 10px;
  vertical-align: middle;
}

/* ===== Today Section ===== */
.today-section {
  display: flex;
  flex-direction: column;
}

/* Task List (Things3 inspired) */
.task-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.today-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 16px;
  border-radius: var(--radius-md);
  position: relative;
  transition: background 0.2s ease, opacity 0.4s ease, transform 0.4s cubic-bezier(0.25, 0.1, 0.25, 1);
  cursor: default;
}
.today-card:hover {
  background: rgba(0,0,0,0.025);
}
.today-card.completed {
  opacity: 0.45;
}
.today-card.completed:hover {
  opacity: 0.6;
}
.today-card.completed .today-card-title {
  text-decoration: line-through;
  color: var(--text-muted);
}
.today-card.completed .today-priority-dot {
  opacity: 0.3;
}

/* Priority Dot */
.today-priority-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--accent);
  transition: opacity 0.3s;
}
.today-card.priority-high .today-priority-dot { background: var(--warning); }
.today-card.priority-medium .today-priority-dot { background: var(--accent); }
.today-card.priority-low .today-priority-dot { background: var(--text-tertiary); }

/* Card Body */
.today-card-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.today-card-title {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary);
  line-height: 1.4;
  word-break: break-word;
  margin: 0;
  letter-spacing: -0.15px;
  transition: color 0.3s;
}
.today-card-subtitle {
  font-size: 12px;
  color: var(--text-tertiary);
  line-height: 1.4;
  margin: 0;
}

/* Check Button (Circle) */
.today-check-btn {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 1.5px solid rgba(0,0,0,0.12);
  background: transparent;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  opacity: 0;
  transform: scale(0.85);
  transition: all 0.2s cubic-bezier(0.25, 0.1, 0.25, 1);
}
.today-card:hover .today-check-btn {
  opacity: 1;
  transform: scale(1);
}
.today-check-btn:hover {
  border-color: var(--success);
  background: var(--success-soft);
}
.today-check-btn.checked {
  opacity: 1;
  transform: scale(1);
  background: var(--success);
  border-color: var(--success);
}
.today-check-btn svg {
  transform: scale(0);
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.today-check-btn.checked svg {
  transform: scale(1);
}

/* Card Actions */
.today-card-actions {
  position: absolute;
  top: 8px;
  right: 10px;
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.2s;
}
.today-card:hover .today-card-actions {
  opacity: 1;
}
.today-action-btn {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--text-tertiary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
}
.today-action-btn:hover {
  background: rgba(0,0,0,0.05);
  color: var(--text-secondary);
}
.today-action-btn.delete:hover {
  background: rgba(201, 90, 100, 0.08);
  color: var(--error);
}

/* Subgroup Label */
.subgroup-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-tertiary);
  text-transform: uppercase;
  letter-spacing: 0.9px;
  padding: 16px 16px 6px;
  margin: 0;
}
.subgroup-label.overdue {
  color: var(--error);
}

/* Today Empty */
.today-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 64px 20px;
  text-align: center;
  gap: 10px;
  color: var(--text-muted);
}
.today-empty svg {
  opacity: 0.25;
  margin-bottom: 4px;
}
.today-empty p {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-secondary);
  margin: 0;
}
.today-empty span {
  font-size: 13px;
  color: var(--text-tertiary);
}

/* ===== Quick Add ===== */
.quick-add-section {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.quick-add-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--surface-2);
  backdrop-filter: blur(16px) saturate(1.3);
  -webkit-backdrop-filter: blur(16px) saturate(1.3);
  border-radius: var(--radius-md);
  padding: 10px 14px;
  transition: all 0.3s cubic-bezier(0.25, 0.1, 0.25, 1);
  box-shadow: var(--shadow-xs);
  border: 1px solid rgba(255,255,255,0.5);
}
.quick-add-bar:focus-within {
  background: var(--surface-3);
  box-shadow: var(--shadow-md);
  border-color: rgba(91, 127, 230, 0.15);
}
.quick-add-btn {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  border: none;
  background: var(--accent);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.2s;
}
.quick-add-btn:hover:not(:disabled) {
  background: var(--accent-hover);
  transform: scale(1.05);
}
.quick-add-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.quick-input {
  flex: 1;
  border: none;
  background: transparent;
  font-size: 15px;
  color: var(--text-primary);
  outline: none;
  min-width: 0;
  padding: 0;
}
.quick-input::placeholder {
  color: var(--text-muted);
}
.quick-submit-btn {
  padding: 0 14px;
  height: 30px;
  border-radius: 9px;
  border: none;
  background: var(--accent);
  color: white;
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.2s;
}
.quick-submit-btn:hover:not(:disabled) {
  background: var(--accent-hover);
  transform: scale(1.02);
}
.quick-submit-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.quick-expand-btn {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  border: 1px solid rgba(0,0,0,0.06);
  background: transparent;
  color: var(--text-tertiary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.2s;
}
.quick-expand-btn:hover {
  border-color: rgba(91, 127, 230, 0.2);
  color: var(--text-secondary);
  background: var(--accent-soft);
}
.quick-expand-btn.active {
  background: var(--accent-soft);
  border-color: rgba(91, 127, 230, 0.15);
  color: var(--accent);
}
.quick-expand-btn svg {
  transition: transform 0.25s;
}
.quick-expand-btn svg.rotated {
  transform: rotate(180deg);
}

/* Advanced Panel */
.advanced-panel {
  background: var(--surface-2);
  backdrop-filter: blur(16px) saturate(1.3);
  -webkit-backdrop-filter: blur(16px) saturate(1.3);
  border-radius: 0 0 var(--radius-md) var(--radius-md);
  padding: 16px 18px 20px;
  margin-top: -4px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  border: 1px solid rgba(255,255,255,0.5);
  border-top: none;
}
.advanced-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.advanced-label {
  font-size: 12px;
  font-weight: 550;
  color: var(--text-tertiary);
  min-width: 48px;
  flex-shrink: 0;
}
.advanced-inputs {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
}
.advanced-date,
.advanced-select {
  padding: 6px 10px;
  border: 1px solid rgba(0,0,0,0.06);
  border-radius: 8px;
  background: rgba(255,255,255,0.4);
  color: var(--text-primary);
  font-size: 13px;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.advanced-date:focus,
.advanced-select:focus {
  border-color: rgba(91, 127, 230, 0.25);
  box-shadow: 0 0 0 3px rgba(91, 127, 230, 0.06);
}
.advanced-date { flex: 1; }
.advanced-select { min-width: 110px; }
.advanced-sep {
  color: var(--text-muted);
  font-size: 13px;
}
.priority-pills,
.tag-pills {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.priority-pill,
.tag-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid rgba(0,0,0,0.06);
  background: rgba(255,255,255,0.35);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}
.priority-pill:hover,
.tag-pill:hover {
  border-color: rgba(0,0,0,0.1);
  background: rgba(255,255,255,0.7);
}
.priority-pill.active,
.tag-pill.active {
  background: var(--accent-soft);
  border-color: rgba(91, 127, 230, 0.18);
  color: var(--accent);
}
.priority-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

/* ===== Edit mode ===== */
.task-edit-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding-left: 22px;
}
.task-edit-input {
  flex: 1;
  padding: 8px 12px;
  border: 1px solid rgba(0,0,0,0.08);
  border-radius: 10px;
  background: rgba(255,255,255,0.6);
  color: var(--text-primary);
  font-size: 15px;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.task-edit-input:focus {
  border-color: rgba(91, 127, 230, 0.25);
  box-shadow: 0 0 0 3px rgba(91, 127, 230, 0.06);
}
.task-edit-actions {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}
.edit-btn {
  padding: 7px 14px;
  border-radius: 9px;
  border: none;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}
.edit-btn.save {
  background: var(--accent);
  color: white;
}
.edit-btn.save:hover {
  background: var(--accent-hover);
}
.edit-btn.cancel {
  background: rgba(0,0,0,0.04);
  color: var(--text-secondary);
}
.edit-btn.cancel:hover {
  background: rgba(0,0,0,0.08);
}

/* ===== Time Stream ===== */
.time-stream {
  display: flex;
  flex-direction: column;
  gap: 40px;
}
.stream-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.stream-header {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 0 4px;
  margin-bottom: 4px;
}
.stream-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--text-tertiary);
  margin: 0;
  text-transform: uppercase;
  letter-spacing: 0.6px;
}
.stream-subtitle {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-muted);
}
.stream-tasks {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.stream-task {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  transition: background 0.2s;
  cursor: default;
}
.stream-task:hover {
  background: rgba(0,0,0,0.02);
}
.stream-task.completed .stream-task-title {
  text-decoration: line-through;
  color: var(--text-muted);
}
.stream-task-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--text-muted);
}
.stream-task-dot.done { background: var(--success); }
.stream-task-dot.partial { background: linear-gradient(135deg, var(--success), var(--warning)); }
.stream-task-dot.pending { background: var(--warning); }
.stream-task-content {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.stream-task-title {
  font-size: 14px;
  font-weight: 450;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.stream-task-badge {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  background: rgba(0,0,0,0.03);
  padding: 2px 7px;
  border-radius: 999px;
  flex-shrink: 0;
}
.stream-check {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1.5px solid rgba(0,0,0,0.10);
  background: transparent;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  opacity: 0;
  transition: all 0.2s;
}
.stream-task:hover .stream-check {
  opacity: 1;
}
.stream-check:hover {
  border-color: var(--success);
  background: var(--success-soft);
}
.stream-check.checked {
  opacity: 1;
  background: var(--success);
  border-color: var(--success);
}
.stream-empty {
  padding: 20px 0;
  text-align: center;
  color: var(--text-muted);
  font-size: 13px;
}

/* ===== Animations ===== */
.expand-enter-active {
  transition: all 0.3s cubic-bezier(0.25, 0.1, 0.25, 1);
  max-height: 400px;
}
.expand-enter-from,
.expand-leave-to {
  opacity: 0;
  max-height: 0;
  overflow: hidden;
}
.expand-leave-active {
  transition: all 0.2s cubic-bezier(0.4, 0, 1, 1);
  max-height: 400px;
  overflow: hidden;
}

/* ===== Responsive ===== */
@media (max-width: 640px) {
  .plan-flow-page {
    padding: 24px 16px 48px;
    gap: 28px;
  }
  .workspace-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
  }
  .section-title {
    font-size: 36px;
  }
  .today-card-actions {
    opacity: 1;
  }
  .today-check-btn {
    opacity: 1;
    transform: scale(1);
  }
  .stream-check {
    opacity: 1;
  }
}
</style>'''

output = prefix + new_style

with open('src/pages/Plan/PlanTasksPage.vue', 'w', encoding='utf-8') as f:
    f.write(output)

print('Done. New file length:', len(output))
