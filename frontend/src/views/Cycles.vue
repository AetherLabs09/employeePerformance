<template>
  <div class="content-card">
    <div class="search-bar">
      <el-input v-model="searchName" placeholder="周期名称" style="width: 200px;" clearable />
      <el-select v-model="searchType" placeholder="周期类型" clearable style="width: 150px;">
        <el-option label="月度" value="monthly" />
        <el-option label="季度" value="quarterly" />
        <el-option label="半年度" value="semiannual" />
        <el-option label="年度" value="annual" />
        <el-option label="试用期" value="probation" />
        <el-option label="项目专项" value="project" />
        <el-option label="临时任务" value="temporary" />
      </el-select>
      <el-button type="primary" @click="loadData">查询</el-button>
      <el-button type="success" @click="handleAdd">新增周期</el-button>
    </div>
    <el-table :data="filteredData" stripe border>
      <el-table-column prop="name" label="周期名称" min-width="150" />
      <el-table-column prop="type" label="类型" width="100">
        <template #default="{ row }">
          <el-tag>{{ typeMap[row.type] || row.type }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="start_date" label="开始日期" width="120" />
      <el-table-column prop="end_date" label="结束日期" width="120" />
      <el-table-column prop="status" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusMap[row.status]?.type || 'info'">
            {{ statusMap[row.status]?.label || row.status }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="200" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link @click="handleEdit(row)">编辑</el-button>
          <el-button type="success" link @click="handleStart(row)" v-if="row.status === 'pending'">启动</el-button>
          <el-button type="warning" link @click="handleEnd(row)" v-if="row.status === 'active'">结束</el-button>
          <el-button type="danger" link @click="handleDelete(row)" v-if="row.status === 'pending'">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑周期' : '新增周期'" width="500px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
        <el-form-item label="周期名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入周期名称" />
        </el-form-item>
        <el-form-item label="周期类型" prop="type">
          <el-select v-model="form.type" style="width: 100%;">
            <el-option label="月度考核" value="monthly" />
            <el-option label="季度考核" value="quarterly" />
            <el-option label="半年度考核" value="semiannual" />
            <el-option label="年度考核" value="annual" />
            <el-option label="试用期考核" value="probation" />
            <el-option label="项目专项考核" value="project" />
            <el-option label="临时任务考核" value="temporary" />
          </el-select>
        </el-form-item>
        <el-form-item label="开始日期" prop="start_date">
          <el-date-picker v-model="form.start_date" type="date" value-format="YYYY-MM-DD" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="结束日期" prop="end_date">
          <el-date-picker v-model="form.end_date" type="date" value-format="YYYY-MM-DD" style="width: 100%;" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../utils/api'

const searchName = ref('')
const searchType = ref('')
const tableData = ref([])
const dialogVisible = ref(false)
const isEdit = ref(false)
const formRef = ref()

const typeMap = {
  monthly: '月度',
  quarterly: '季度',
  semiannual: '半年度',
  annual: '年度',
  probation: '试用期',
  project: '项目专项',
  temporary: '临时任务'
}

const statusMap = {
  pending: { label: '待启动', type: 'info' },
  active: { label: '进行中', type: 'success' },
  completed: { label: '已结束', type: 'warning' }
}

const form = reactive({
  id: '',
  name: '',
  type: 'monthly',
  start_date: '',
  end_date: '',
  status: 'pending'
})

const rules = {
  name: [{ required: true, message: '请输入周期名称', trigger: 'blur' }],
  type: [{ required: true, message: '请选择周期类型', trigger: 'change' }],
  start_date: [{ required: true, message: '请选择开始日期', trigger: 'change' }],
  end_date: [{ required: true, message: '请选择结束日期', trigger: 'change' }]
}

const filteredData = computed(() => {
  return tableData.value.filter(item => {
    if (searchName.value && !item.name.includes(searchName.value)) return false
    if (searchType.value && item.type !== searchType.value) return false
    return true
  })
})

const loadData = async () => {
  try {
    tableData.value = await api.get('/cycles')
  } catch (err) {
    console.error(err)
  }
}

const resetForm = () => {
  Object.assign(form, {
    id: '',
    name: '',
    type: 'monthly',
    start_date: '',
    end_date: '',
    status: 'pending'
  })
}

const handleAdd = () => {
  resetForm()
  isEdit.value = false
  dialogVisible.value = true
}

const handleEdit = (row) => {
  Object.assign(form, row)
  isEdit.value = true
  dialogVisible.value = true
}

const handleSubmit = async () => {
  await formRef.value.validate()
  try {
    if (isEdit.value) {
      await api.put(`/cycles/${form.id}`, form)
      ElMessage.success('修改成功')
    } else {
      await api.post('/cycles', form)
      ElMessage.success('新增成功')
    }
    dialogVisible.value = false
    loadData()
  } catch (err) {
    console.error(err)
  }
}

const handleStart = async (row) => {
  await ElMessageBox.confirm('确定要启动该考核周期吗？', '提示', { type: 'warning' })
  try {
    await api.put(`/cycles/${row.id}`, { ...row, status: 'active' })
    ElMessage.success('启动成功')
    loadData()
  } catch (err) {
    console.error(err)
  }
}

const handleEnd = async (row) => {
  await ElMessageBox.confirm('确定要结束该考核周期吗？', '提示', { type: 'warning' })
  try {
    await api.put(`/cycles/${row.id}`, { ...row, status: 'completed' })
    ElMessage.success('结束成功')
    loadData()
  } catch (err) {
    console.error(err)
  }
}

const handleDelete = async (row) => {
  await ElMessageBox.confirm('确定要删除该考核周期吗？', '提示', { type: 'warning' })
  try {
    await api.delete(`/cycles/${row.id}`)
    ElMessage.success('删除成功')
    loadData()
  } catch (err) {
    console.error(err)
  }
}

onMounted(() => {
  loadData()
})
</script>
