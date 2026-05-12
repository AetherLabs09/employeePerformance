<template>
  <div class="content-card">
    <div class="search-bar">
      <el-input v-model="searchName" placeholder="方案名称" style="width: 200px;" clearable />
      <el-select v-model="searchStatus" placeholder="状态" clearable style="width: 150px;">
        <el-option label="草稿" value="draft" />
        <el-option label="已发布" value="published" />
        <el-option label="进行中" value="active" />
        <el-option label="已结束" value="completed" />
      </el-select>
      <el-button type="primary" @click="loadData">查询</el-button>
      <el-button type="success" @click="handleAdd">新增方案</el-button>
    </div>
    <el-table :data="filteredData" stripe border>
      <el-table-column prop="name" label="方案名称" min-width="150" />
      <el-table-column prop="cycle_name" label="考核周期" width="120" />
      <el-table-column prop="scope" label="考核范围" width="100">
        <template #default="{ row }">
          {{ row.scope === 'company' ? '全公司' : '部门' }}
        </template>
      </el-table-column>
      <el-table-column prop="department_name" label="部门" width="100" />
      <el-table-column prop="start_date" label="开始日期" width="110" />
      <el-table-column prop="end_date" label="结束日期" width="110" />
      <el-table-column prop="status" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusMap[row.status]?.type || 'info'">
            {{ statusMap[row.status]?.label || row.status }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="220" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link @click="handleView(row)">查看</el-button>
          <el-button type="primary" link @click="handleEdit(row)" v-if="row.status === 'draft'">编辑</el-button>
          <el-button type="success" link @click="handlePublish(row)" v-if="row.status === 'draft'">发布</el-button>
          <el-button type="danger" link @click="handleDelete(row)" v-if="row.status === 'draft'">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑方案' : '新增方案'" width="800px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="120px">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="方案名称" prop="name">
              <el-input v-model="form.name" placeholder="请输入方案名称" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="考核周期" prop="cycle_id">
              <el-select v-model="form.cycle_id" style="width: 100%;">
                <el-option v-for="c in cycles" :key="c.id" :label="c.name" :value="c.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="考核范围" prop="scope">
              <el-select v-model="form.scope" style="width: 100%;" @change="onScopeChange">
                <el-option label="全公司" value="company" />
                <el-option label="部门" value="department" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="部门" prop="department_id" v-if="form.scope === 'department'">
              <el-select v-model="form.department_id" style="width: 100%;">
                <el-option v-for="d in departments" :key="d.id" :label="d.name" :value="d.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="考评开始日期" prop="start_date">
              <el-date-picker v-model="form.start_date" type="date" value-format="YYYY-MM-DD" style="width: 100%;" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="考评结束日期" prop="end_date">
              <el-date-picker v-model="form.end_date" type="date" value-format="YYYY-MM-DD" style="width: 100%;" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="评分层级" prop="evaluation_levels">
              <el-input-number v-model="form.evaluation_levels" :min="1" :max="5" style="width: 100%;" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="自评权重(%)" prop="self_weight">
              <el-input-number v-model="form.self_weight" :min="0" :max="100" style="width: 100%;" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="上级权重(%)" prop="superior_weight">
              <el-input-number v-model="form.superior_weight" :min="0" :max="100" style="width: 100%;" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="考核对象" required>
          <el-button type="primary" size="small" @click="addParticipant" style="margin-bottom: 10px;">添加考核对象</el-button>
          <el-table :data="form.participants" border size="small" v-if="form.participants.length > 0">
            <el-table-column label="员工" min-width="150">
              <template #default="{ row, $index }">
                <el-select v-model="row.user_id" style="width: 100%;" filterable>
                  <el-option v-for="u in users" :key="u.id" :label="`${u.name} (${u.position || ''})`" :value="u.id" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="绩效模板" min-width="150">
              <template #default="{ row }">
                <el-select v-model="row.template_id" style="width: 100%;" filterable>
                  <el-option v-for="t in templates" :key="t.id" :label="t.name" :value="t.id" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="80">
              <template #default="{ $index }">
                <el-button type="danger" link size="small" @click="removeParticipant($index)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-empty v-else description="暂无考核对象" :image-size="60" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="viewDialogVisible" title="方案详情" width="700px">
      <el-descriptions :column="2" border>
        <el-descriptions-item label="方案名称">{{ viewData.name }}</el-descriptions-item>
        <el-descriptions-item label="考核周期">{{ viewData.cycle_name }}</el-descriptions-item>
        <el-descriptions-item label="考核范围">{{ viewData.scope === 'company' ? '全公司' : '部门' }}</el-descriptions-item>
        <el-descriptions-item label="部门">{{ viewData.department_name || '-' }}</el-descriptions-item>
        <el-descriptions-item label="开始日期">{{ viewData.start_date }}</el-descriptions-item>
        <el-descriptions-item label="结束日期">{{ viewData.end_date }}</el-descriptions-item>
        <el-descriptions-item label="自评权重">{{ viewData.self_weight }}%</el-descriptions-item>
        <el-descriptions-item label="上级权重">{{ viewData.superior_weight }}%</el-descriptions-item>
      </el-descriptions>
      <h4 style="margin: 20px 0 10px;">考核对象</h4>
      <el-table :data="viewData.participants || []" border size="small">
        <el-table-column prop="user_name" label="员工姓名" />
        <el-table-column prop="position" label="岗位" />
        <el-table-column prop="department_name" label="部门" />
        <el-table-column prop="template_name" label="绩效模板" />
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="participantStatusMap[row.status]?.type || 'info'" size="small">
              {{ participantStatusMap[row.status]?.label || row.status }}
            </el-tag>
          </template>
        </el-table-column>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../utils/api'

const searchName = ref('')
const searchStatus = ref('')
const tableData = ref([])
const cycles = ref([])
const departments = ref([])
const users = ref([])
const templates = ref([])
const dialogVisible = ref(false)
const viewDialogVisible = ref(false)
const isEdit = ref(false)
const formRef = ref()
const viewData = ref({})

const statusMap = {
  draft: { label: '草稿', type: 'info' },
  published: { label: '已发布', type: 'success' },
  active: { label: '进行中', type: 'primary' },
  completed: { label: '已结束', type: 'warning' }
}

const participantStatusMap = {
  pending: { label: '待自评', type: 'info' },
  self_submitted: { label: '待上级评', type: 'warning' },
  completed: { label: '已完成', type: 'success' }
}

const form = reactive({
  id: '',
  name: '',
  cycle_id: '',
  department_id: '',
  scope: 'company',
  start_date: '',
  end_date: '',
  evaluation_levels: 2,
  self_weight: 30,
  superior_weight: 70,
  status: 'draft',
  participants: []
})

const rules = {
  name: [{ required: true, message: '请输入方案名称', trigger: 'blur' }],
  cycle_id: [{ required: true, message: '请选择考核周期', trigger: 'change' }],
  start_date: [{ required: true, message: '请选择开始日期', trigger: 'change' }],
  end_date: [{ required: true, message: '请选择结束日期', trigger: 'change' }]
}

const filteredData = computed(() => {
  return tableData.value.filter(item => {
    if (searchName.value && !item.name.includes(searchName.value)) return false
    if (searchStatus.value && item.status !== searchStatus.value) return false
    return true
  })
})

const loadData = async () => {
  try {
    tableData.value = await api.get('/plans')
  } catch (err) {
    console.error(err)
  }
}

const loadOptions = async () => {
  try {
    cycles.value = await api.get('/cycles')
    departments.value = await api.get('/departments')
    users.value = await api.get('/users')
    templates.value = await api.get('/templates')
  } catch (err) {
    console.error(err)
  }
}

const resetForm = () => {
  Object.assign(form, {
    id: '',
    name: '',
    cycle_id: '',
    department_id: '',
    scope: 'company',
    start_date: '',
    end_date: '',
    evaluation_levels: 2,
    self_weight: 30,
    superior_weight: 70,
    status: 'draft',
    participants: []
  })
}

const handleAdd = () => {
  resetForm()
  isEdit.value = false
  dialogVisible.value = true
}

const handleEdit = async (row) => {
  try {
    const detail = await api.get(`/plans/${row.id}`)
    Object.assign(form, {
      id: detail.id,
      name: detail.name,
      cycle_id: detail.cycle_id,
      department_id: detail.department_id,
      scope: detail.scope,
      start_date: detail.start_date,
      end_date: detail.end_date,
      evaluation_levels: detail.evaluation_levels,
      self_weight: detail.self_weight,
      superior_weight: detail.superior_weight,
      status: detail.status,
      participants: (detail.participants || []).map(p => ({
        user_id: p.user_id,
        template_id: p.template_id
      }))
    })
    isEdit.value = true
    dialogVisible.value = true
  } catch (err) {
    console.error(err)
  }
}

const handleView = async (row) => {
  try {
    viewData.value = await api.get(`/plans/${row.id}`)
    viewDialogVisible.value = true
  } catch (err) {
    console.error(err)
  }
}

const handleSubmit = async () => {
  await formRef.value.validate()
  if (form.participants.length === 0) {
    ElMessage.warning('请至少添加一个考核对象')
    return
  }
  try {
    if (isEdit.value) {
      await api.put(`/plans/${form.id}`, form)
      ElMessage.success('修改成功')
    } else {
      await api.post('/plans', form)
      ElMessage.success('新增成功')
    }
    dialogVisible.value = false
    loadData()
  } catch (err) {
    console.error(err)
  }
}

const handlePublish = async (row) => {
  await ElMessageBox.confirm('确定要发布该考核方案吗？发布后员工可开始自评。', '提示', { type: 'warning' })
  try {
    await api.put(`/plans/${row.id}`, { ...row, status: 'published' })
    ElMessage.success('发布成功')
    loadData()
  } catch (err) {
    console.error(err)
  }
}

const handleDelete = async (row) => {
  await ElMessageBox.confirm('确定要删除该考核方案吗？', '提示', { type: 'warning' })
  try {
    await api.delete(`/plans/${row.id}`)
    ElMessage.success('删除成功')
    loadData()
  } catch (err) {
    console.error(err)
  }
}

const addParticipant = () => {
  form.participants.push({ user_id: '', template_id: '' })
}

const removeParticipant = (index) => {
  form.participants.splice(index, 1)
}

const onScopeChange = () => {
  if (form.scope === 'company') {
    form.department_id = ''
  }
}

onMounted(() => {
  loadData()
  loadOptions()
})
</script>
