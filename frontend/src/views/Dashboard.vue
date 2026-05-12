<template>
  <div>
    <div class="content-card" style="margin-bottom: 20px;">
      <el-row :gutter="20">
        <el-col :span="6">
          <el-statistic title="待自评考核" :value="stats.pendingSelf" />
        </el-col>
        <el-col :span="6">
          <el-statistic title="待上级考评" :value="stats.pendingSuperior" />
        </el-col>
        <el-col :span="6">
          <el-statistic title="已完成考核" :value="stats.completed" />
        </el-col>
        <el-col :span="6">
          <el-statistic title="绩效指标数" :value="stats.indicators" />
        </el-col>
      </el-row>
    </div>
    <el-row :gutter="20">
      <el-col :span="12">
        <div class="content-card">
          <h3 style="margin-bottom: 15px;">待办事项</h3>
          <el-timeline v-if="todos.length > 0">
            <el-timeline-item v-for="todo in todos" :key="todo.id" :timestamp="todo.date" placement="top">
              <el-card shadow="hover">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                  <span>{{ todo.title }}</span>
                  <el-tag :type="todo.type">{{ todo.status }}</el-tag>
                </div>
              </el-card>
            </el-timeline-item>
          </el-timeline>
          <el-empty v-else description="暂无待办事项" />
        </div>
      </el-col>
      <el-col :span="12">
        <div class="content-card">
          <h3 style="margin-bottom: 15px;">快捷入口</h3>
          <el-row :gutter="15">
            <el-col :span="8" v-for="item in quickLinks" :key="item.path">
              <el-card shadow="hover" style="cursor: pointer; text-align: center; margin-bottom: 15px;" @click="$router.push(item.path)">
                <el-icon :size="30" :color="item.color"><component :is="item.icon" /></el-icon>
                <div style="margin-top: 10px;">{{ item.title }}</div>
              </el-card>
            </el-col>
          </el-row>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import api from '../utils/api'
import { useUserStore } from '../stores/user'

const userStore = useUserStore()
const stats = reactive({
  pendingSelf: 0,
  pendingSuperior: 0,
  completed: 0,
  indicators: 0
})
const todos = ref([])

const quickLinks = [
  { title: '绩效指标库', path: '/indicators', icon: 'DataLine', color: '#409EFF' },
  { title: '员工自评', path: '/self-assessment', icon: 'EditPen', color: '#67C23A' },
  { title: '绩效结果', path: '/results', icon: 'DataAnalysis', color: '#E6A23C' }
]

onMounted(async () => {
  try {
    const indicators = await api.get('/indicators')
    stats.indicators = indicators.length
    
    if (userStore.user) {
      const myAssessments = await api.get(`/my-assessments?user_id=${userStore.user.id}`)
      stats.pendingSelf = myAssessments.filter(a => a.status === 'pending').length
      stats.completed = myAssessments.filter(a => a.status === 'completed').length
      
      if (userStore.user.role !== 'employee') {
        const subAssessments = await api.get(`/subordinate-assessments?superior_id=${userStore.user.id}`)
        stats.pendingSuperior = subAssessments.filter(a => a.status === 'self_submitted').length
      }
      
      todos.value = myAssessments.slice(0, 5).map(a => ({
        id: a.id,
        title: `${a.plan_name} - ${a.cycle_name}`,
        date: a.end_date,
        status: a.status === 'pending' ? '待自评' : a.status === 'self_submitted' ? '待上级评' : '已完成',
        type: a.status === 'pending' ? 'warning' : a.status === 'self_submitted' ? 'info' : 'success'
      }))
    }
  } catch (err) {
    console.error(err)
  }
})
</script>
