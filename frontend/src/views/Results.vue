<template>
  <div class="content-card">
    <div class="search-bar">
      <el-select v-model="searchPlan" placeholder="考核方案" clearable style="width: 200px;">
        <el-option v-for="p in plans" :key="p.id" :label="p.name" :value="p.id" />
      </el-select>
      <el-input v-model="searchName" placeholder="员工姓名" style="width: 150px;" clearable />
      <el-button type="primary" @click="loadData">查询</el-button>
      <el-button type="success" @click="handleExport">导出</el-button>
    </div>
    <el-table :data="tableData" stripe border>
      <el-table-column prop="user_name" label="员工姓名" width="100" />
      <el-table-column prop="position" label="岗位" width="100" />
      <el-table-column prop="department_name" label="部门" width="100" />
      <el-table-column prop="total_score" label="综合得分" width="100">
        <template #default="{ row }">
          <span :style="{ color: getScoreColor(row.total_score) }">{{ row.total_score?.toFixed(1) || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="grade_name" label="绩效等级" width="100">
        <template #default="{ row }">
          <el-tag v-if="row.grade_name" :type="getGradeType(row.grade_name)">{{ row.grade_name }}</el-tag>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column prop="final_comment" label="综合评价" min-width="200" show-overflow-tooltip />
      <el-table-column prop="created_at" label="评定时间" width="160">
        <template #default="{ row }">
          {{ row.created_at ? new Date(row.created_at).toLocaleString() : '-' }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="100" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link @click="handleDetail(row)">详情</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="detailDialogVisible" title="绩效详情" width="800px">
      <el-descriptions :column="2" border style="margin-bottom: 20px;">
        <el-descriptions-item label="员工姓名">{{ detailData.user_name }}</el-descriptions-item>
        <el-descriptions-item label="岗位">{{ detailData.position }}</el-descriptions-item>
        <el-descriptions-item label="部门">{{ detailData.department_name }}</el-descriptions-item>
        <el-descriptions-item label="综合得分">
          <span :style="{ color: getScoreColor(detailData.total_score), fontWeight: 'bold', fontSize: '18px' }">
            {{ detailData.total_score?.toFixed(1) }}
          </span>
        </el-descriptions-item>
        <el-descriptions-item label="绩效等级">
          <el-tag v-if="detailData.grade_name" :type="getGradeType(detailData.grade_name)" size="large">
            {{ detailData.grade_name }}
          </el-tag>
        </el-descriptions-item>
      </el-descriptions>
      <h4 style="margin-bottom: 10px;">评分明细</h4>
      <el-table :data="detailData.items || []" border size="small">
        <el-table-column prop="indicator_name" label="指标名称" />
        <el-table-column prop="weight" label="权重(%)" width="80" />
        <el-table-column prop="self_score" label="自评得分" width="90" />
        <el-table-column prop="superior_score" label="上级评分" width="90" />
        <el-table-column label="加权得分" width="100">
          <template #default="{ row }">
            {{ ((row.self_score * 0.3 + row.superior_score * 0.7) * row.weight / 100).toFixed(2) }}
          </template>
        </el-table-column>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import api from '../utils/api'

const searchPlan = ref('')
const searchName = ref('')
const tableData = ref([])
const plans = ref([])
const detailDialogVisible = ref(false)
const detailData = ref({})

const getScoreColor = (score) => {
  if (!score) return '#909399'
  if (score >= 90) return '#67C23A'
  if (score >= 75) return '#409EFF'
  if (score >= 60) return '#E6A23C'
  return '#F56C6C'
}

const getGradeType = (grade) => {
  const map = { '优秀': 'success', '良好': 'primary', '合格': 'warning', '不合格': 'danger' }
  return map[grade] || 'info'
}

const loadData = async () => {
  try {
    let query = '/results?'
    if (searchPlan.value) query += `plan_id=${searchPlan.value}&`
    if (searchName.value) query += `user_name=${searchName.value}`
    tableData.value = await api.get(query)
  } catch (err) {
    console.error(err)
  }
}

const loadPlans = async () => {
  try {
    plans.value = await api.get('/plans')
  } catch (err) {
    console.error(err)
  }
}

const handleDetail = async (row) => {
  try {
    const selfAssessments = await api.get(`/self-assessments?plan_id=${row.plan_id}&user_id=${row.user_id}`)
    const superiorAssessments = await api.get(`/superior-assessments?plan_id=${row.plan_id}&user_id=${row.user_id}`)
    
    const superiorMap = {}
    superiorAssessments.forEach(sa => { superiorMap[sa.indicator_id] = sa })
    
    detailData.value = {
      ...row,
      items: selfAssessments.map(sa => ({
        indicator_name: sa.indicator_name,
        weight: sa.weight || 10,
        self_score: sa.self_score || 0,
        superior_score: superiorMap[sa.indicator_id]?.score || 0
      }))
    }
    detailDialogVisible.value = true
  } catch (err) {
    console.error(err)
  }
}

const handleExport = () => {
  ElMessage.info('导出功能开发中')
}

onMounted(() => {
  loadPlans()
  loadData()
})
</script>
