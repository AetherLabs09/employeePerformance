<template>
  <div class="content-card">
    <el-table :data="tableData" stripe border>
      <el-table-column prop="plan_name" label="考核方案" min-width="150" />
      <el-table-column prop="cycle_name" label="考核周期" width="100" />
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
          <el-button type="primary" link @click="handleAssess(row)" v-if="row.status === 'pending'">去自评</el-button>
          <el-button type="primary" link @click="handleView(row)" v-else>查看</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="assessDialogVisible" title="员工自评" width="900px">
      <el-alert title="请根据各项KPI指标进行自评打分，并填写工作述职总结" type="info" :closable="false" style="margin-bottom: 20px;" />
      <el-table :data="assessData" border>
        <el-table-column prop="indicator_name" label="指标名称" min-width="150" />
        <el-table-column prop="type" label="类型" width="80">
          <template #default="{ row }">{{ row.type === 'quantitative' ? '定量' : '定性' }}</template>
        </el-table-column>
        <el-table-column prop="max_score" label="满分" width="80" />
        <el-table-column label="自评得分" width="150">
          <template #default="{ row }">
            <el-input-number v-model="row.self_score" :min="0" :max="row.max_score" size="small" style="width: 100%;" />
          </template>
        </el-table-column>
        <el-table-column label="工作描述" min-width="200">
          <template #default="{ row }">
            <el-input v-model="row.description" type="textarea" :rows="2" placeholder="请填写工作成果描述" size="small" />
          </template>
        </el-table-column>
      </el-table>
      <div style="margin-top: 20px;">
        <el-button type="primary" @click="handleSaveDraft">保存草稿</el-button>
        <el-button type="success" @click="handleSubmit">提交自评</el-button>
      </div>
    </el-dialog>
    <el-dialog v-model="viewDialogVisible" title="自评详情" width="800px">
      <el-table :data="viewData" border>
        <el-table-column prop="indicator_name" label="指标名称" min-width="150" />
        <el-table-column prop="type" label="类型" width="80">
          <template #default="{ row }">{{ row.type === 'quantitative' ? '定量' : '定性' }}</template>
        </el-table-column>
        <el-table-column prop="max_score" label="满分" width="80" />
        <el-table-column prop="self_score" label="自评得分" width="100" />
        <el-table-column prop="description" label="工作描述" min-width="200" show-overflow-tooltip />
        <el-table-column prop="status" label="状态" width="80">
          <template #default="{ row }">
            <el-tag :type="row.status === 'submitted' ? 'success' : 'info'" size="small">
              {{ row.status === 'submitted' ? '已提交' : '草稿' }}
            </el-tag>
          </template>
        </el-table-column>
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

const statusMap = {
  pending: { label: '待自评', type: 'warning' },
  self_submitted: { label: '待上级评', type: 'info' },
  completed: { label: '已完成', type: 'success' }
}

const loadData = async () => {
  if (!userStore.user) return
  try {
    tableData.value = await api.get(`/my-assessments?user_id=${userStore.user.id}`)
  } catch (err) {
    console.error(err)
  }
}

const handleAssess = async (row) => {
  currentPlan.value = row
  try {
    const templateDetail = await api.get(`/templates/${row.template_id}`)
    const selfAssessments = await api.get(`/self-assessments?plan_id=${row.plan_id}&user_id=${userStore.user.id}`)
    const selfMap = {}
    selfAssessments.forEach(sa => { selfMap[sa.indicator_id] = sa })
    
    assessData.value = (templateDetail.indicators || []).map(ind => ({
      indicator_id: ind.indicator_id,
      indicator_name: ind.name,
      type: ind.type,
      max_score: ind.max_score,
      weight: ind.weight,
      self_score: selfMap[ind.indicator_id]?.self_score || 0,
      description: selfMap[ind.indicator_id]?.description || ''
    }))
    assessDialogVisible.value = true
  } catch (err) {
    console.error(err)
  }
}

const handleView = async (row) => {
  try {
    viewData.value = await api.get(`/self-assessments?plan_id=${row.plan_id}&user_id=${userStore.user.id}`)
    viewDialogVisible.value = true
  } catch (err) {
    console.error(err)
  }
}

const handleSaveDraft = async () => {
  try {
    for (const item of assessData.value) {
      await api.post('/self-assessments', {
        plan_id: currentPlan.value.plan_id,
        user_id: userStore.user.id,
        indicator_id: item.indicator_id,
        self_score: item.self_score,
        description: item.description
      })
    }
    ElMessage.success('保存成功')
  } catch (err) {
    console.error(err)
  }
}

const handleSubmit = async () => {
  const hasEmpty = assessData.value.some(item => !item.self_score && item.self_score !== 0)
  if (hasEmpty) {
    ElMessage.warning('请完成所有指标的自评打分')
    return
  }
  await handleSaveDraft()
  await ElMessageBox.confirm('确定要提交自评吗？提交后将无法修改。', '提示', { type: 'warning' })
  try {
    await api.post('/self-assessments/submit', {
      plan_id: currentPlan.value.plan_id,
      user_id: userStore.user.id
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
