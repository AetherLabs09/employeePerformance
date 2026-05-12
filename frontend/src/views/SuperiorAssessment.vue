<template>
  <div class="content-card">
    <el-table :data="tableData" stripe border>
      <el-table-column prop="plan_name" label="考核方案" min-width="150" />
      <el-table-column prop="user_name" label="员工姓名" width="100" />
      <el-table-column prop="position" label="岗位" width="100" />
      <el-table-column prop="start_date" label="开始日期" width="110" />
      <el-table-column prop="end_date" label="结束日期" width="110" />
      <el-table-column prop="status" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusMap[row.status]?.type || 'info'">
            {{ statusMap[row.status]?.label || row.status }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link @click="handleAssess(row)" v-if="row.status === 'self_submitted'">去考评</el-button>
          <el-button type="primary" link @click="handleView(row)" v-else-if="row.status === 'completed'">查看</el-button>
          <span v-else style="color: #909399;">等待员工自评</span>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="assessDialogVisible" title="上级考评" width="1000px">
      <el-alert title="请查看员工自评内容，依据实际工作完成情况进行评分" type="info" :closable="false" style="margin-bottom: 20px;" />
      <el-table :data="assessData" border>
        <el-table-column prop="indicator_name" label="指标名称" min-width="120" />
        <el-table-column prop="max_score" label="满分" width="70" />
        <el-table-column prop="weight" label="权重(%)" width="80" />
        <el-table-column prop="self_score" label="自评得分" width="90" />
        <el-table-column prop="description" label="员工描述" min-width="150" show-overflow-tooltip />
        <el-table-column label="上级评分" width="120">
          <template #default="{ row }">
            <el-input-number v-model="row.score" :min="0" :max="row.max_score" size="small" style="width: 100%;" />
          </template>
        </el-table-column>
        <el-table-column label="评价意见" min-width="150">
          <template #default="{ row }">
            <el-input v-model="row.comment" type="textarea" :rows="2" placeholder="评价意见" size="small" />
          </template>
        </el-table-column>
      </el-table>
      <div style="margin-top: 15px;">
        <el-form-item label="工作改进建议">
          <el-input v-model="suggestion" type="textarea" :rows="3" placeholder="请填写对员工的工作改进建议" />
        </el-form-item>
      </div>
      <template #footer>
        <el-button @click="assessDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSaveDraft">保存</el-button>
        <el-button type="success" @click="handleSubmit">提交考评</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="viewDialogVisible" title="考评详情" width="900px">
      <el-table :data="viewData" border>
        <el-table-column prop="indicator_name" label="指标名称" min-width="120" />
        <el-table-column prop="max_score" label="满分" width="70" />
        <el-table-column prop="self_score" label="自评得分" width="90" />
        <el-table-column prop="description" label="员工描述" min-width="150" show-overflow-tooltip />
        <el-table-column prop="score" label="上级评分" width="90" />
        <el-table-column prop="comment" label="评价意见" min-width="150" show-overflow-tooltip />
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../utils/api'
import { useUserStore } from '../stores/user'

const userStore = useUserStore()
const tableData = ref([])
const assessDialogVisible = ref(false)
const viewDialogVisible = ref(false)
const assessData = ref([])
const viewData = ref([])
const currentPlan = ref(null)
const suggestion = ref('')

const statusMap = {
  pending: { label: '待自评', type: 'info' },
  self_submitted: { label: '待上级评', type: 'warning' },
  completed: { label: '已完成', type: 'success' }
}

const loadData = async () => {
  if (!userStore.user) return
  try {
    tableData.value = await api.get(`/subordinate-assessments?superior_id=${userStore.user.id}`)
  } catch (err) {
    console.error(err)
  }
}

const handleAssess = async (row) => {
  currentPlan.value = row
  suggestion.value = ''
  try {
    const templateDetail = await api.get(`/templates/${row.template_id}`)
    const selfAssessments = await api.get(`/self-assessments?plan_id=${row.plan_id}&user_id=${row.user_id}`)
    const superiorAssessments = await api.get(`/superior-assessments?plan_id=${row.plan_id}&user_id=${row.user_id}&superior_id=${userStore.user.id}`)
    
    const selfMap = {}
    selfAssessments.forEach(sa => { selfMap[sa.indicator_id] = sa })
    const superiorMap = {}
    superiorAssessments.forEach(sa => { superiorMap[sa.indicator_id] = sa })
    
    assessData.value = (templateDetail.indicators || []).map(ind => ({
      indicator_id: ind.indicator_id,
      indicator_name: ind.name,
      type: ind.type,
      max_score: ind.max_score,
      weight: ind.weight,
      self_score: selfMap[ind.indicator_id]?.self_score || 0,
      description: selfMap[ind.indicator_id]?.description || '',
      score: superiorMap[ind.indicator_id]?.score || 0,
      comment: superiorMap[ind.indicator_id]?.comment || ''
    }))
    assessDialogVisible.value = true
  } catch (err) {
    console.error(err)
  }
}

const handleView = async (row) => {
  try {
    const selfAssessments = await api.get(`/self-assessments?plan_id=${row.plan_id}&user_id=${row.user_id}`)
    const superiorAssessments = await api.get(`/superior-assessments?plan_id=${row.plan_id}&user_id=${row.user_id}&superior_id=${userStore.user.id}`)
    
    const superiorMap = {}
    superiorAssessments.forEach(sa => { superiorMap[sa.indicator_id] = sa })
    
    viewData.value = selfAssessments.map(sa => ({
      ...sa,
      score: superiorMap[sa.indicator_id]?.score,
      comment: superiorMap[sa.indicator_id]?.comment
    }))
    viewDialogVisible.value = true
  } catch (err) {
    console.error(err)
  }
}

const handleSaveDraft = async () => {
  try {
    for (const item of assessData.value) {
      await api.post('/superior-assessments', {
        plan_id: currentPlan.value.plan_id,
        user_id: currentPlan.value.user_id,
        indicator_id: item.indicator_id,
        superior_id: userStore.user.id,
        score: item.score,
        comment: item.comment,
        suggestion: suggestion.value
      })
    }
    ElMessage.success('保存成功')
  } catch (err) {
    console.error(err)
  }
}

const handleSubmit = async () => {
  const hasEmpty = assessData.value.some(item => !item.score && item.score !== 0)
  if (hasEmpty) {
    ElMessage.warning('请完成所有指标的评分')
    return
  }
  await handleSaveDraft()
  await ElMessageBox.confirm('确定要提交考评吗？提交后将自动计算绩效等级。', '提示', { type: 'warning' })
  try {
    await api.post('/superior-assessments/submit', {
      plan_id: currentPlan.value.plan_id,
      user_id: currentPlan.value.user_id,
      superior_id: userStore.user.id
    })
    await api.post('/results/calculate', {
      plan_id: currentPlan.value.plan_id,
      user_id: currentPlan.value.user_id
    })
    ElMessage.success('提交成功')
    assessDialogVisible.value = false
    loadData()
  } catch (err) {
    console.error(err)
  }
}

onMounted(() => {
  loadData()
})
</script>
