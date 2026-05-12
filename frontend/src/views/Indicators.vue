<template>
  <div class="content-card">
    <div class="search-bar">
      <el-input v-model="searchName" placeholder="指标名称" style="width: 200px;" clearable />
      <el-select v-model="searchType" placeholder="指标类型" clearable style="width: 150px;">
        <el-option label="定量指标" value="quantitative" />
        <el-option label="定性指标" value="qualitative" />
      </el-select>
      <el-select v-model="searchLevel" placeholder="指标级别" clearable style="width: 150px;">
        <el-option label="公司级" value="company" />
        <el-option label="部门级" value="department" />
        <el-option label="岗位级" value="position" />
      </el-select>
      <el-button type="primary" @click="loadData">查询</el-button>
      <el-button type="success" @click="handleAdd">新增指标</el-button>
    </div>
    <el-table :data="filteredData" stripe border>
      <el-table-column prop="name" label="指标名称" min-width="150" />
      <el-table-column prop="type" label="类型" width="100">
        <template #default="{ row }">
          <el-tag :type="row.type === 'quantitative' ? 'primary' : 'success'">
            {{ row.type === 'quantitative' ? '定量' : '定性' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="category" label="分类" width="120" />
      <el-table-column prop="level" label="级别" width="100">
        <template #default="{ row }">
          {{ levelMap[row.level] || row.level }}
        </template>
      </el-table-column>
      <el-table-column prop="weight" label="权重(%)" width="100" />
      <el-table-column prop="max_score" label="满分" width="80" />
      <el-table-column prop="status" label="状态" width="80">
        <template #default="{ row }">
          <el-tag :type="row.status === 'active' ? 'success' : 'info'">
            {{ row.status === 'active' ? '启用' : '停用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="180" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link @click="handleEdit(row)">编辑</el-button>
          <el-button type="warning" link @click="handleToggleStatus(row)">
            {{ row.status === 'active' ? '停用' : '启用' }}
          </el-button>
          <el-button type="danger" link @click="handleDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑指标' : '新增指标'" width="600px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
        <el-form-item label="指标名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入指标名称" />
        </el-form-item>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="指标类型" prop="type">
              <el-select v-model="form.type" style="width: 100%;">
                <el-option label="定量指标" value="quantitative" />
                <el-option label="定性指标" value="qualitative" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="指标分类" prop="category">
              <el-select v-model="form.category" style="width: 100%;">
                <el-option label="业绩指标" value="performance" />
                <el-option label="能力指标" value="ability" />
                <el-option label="态度指标" value="attitude" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="指标级别" prop="level">
              <el-select v-model="form.level" style="width: 100%;">
                <el-option label="公司级" value="company" />
                <el-option label="部门级" value="department" />
                <el-option label="岗位级" value="position" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="权重(%)" prop="weight">
              <el-input-number v-model="form.weight" :min="0" :max="100" style="width: 100%;" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="满分值" prop="max_score">
              <el-input-number v-model="form.max_score" :min="0" style="width: 100%;" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="计量单位" prop="unit">
              <el-input v-model="form.unit" placeholder="如：万元、件、%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="评分标准" prop="scoring_standard">
          <el-input v-model="form.scoring_standard" type="textarea" :rows="3" placeholder="请输入评分标准" />
        </el-form-item>
        <el-form-item label="计分规则" prop="scoring_rule">
          <el-input v-model="form.scoring_rule" type="textarea" :rows="3" placeholder="请输入计分规则" />
        </el-form-item>
        <el-form-item label="指标说明" prop="description">
          <el-input v-model="form.description" type="textarea" :rows="2" placeholder="请输入指标说明" />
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
const searchLevel = ref('')
const tableData = ref([])
const dialogVisible = ref(false)
const isEdit = ref(false)
const formRef = ref()

const levelMap = { company: '公司级', department: '部门级', position: '岗位级' }

const form = reactive({
  id: '',
  name: '',
  type: 'quantitative',
  category: 'performance',
  level: 'company',
  weight: 10,
  max_score: 100,
  unit: '',
  scoring_standard: '',
  scoring_rule: '',
  description: '',
  status: 'active'
})

const rules = {
  name: [{ required: true, message: '请输入指标名称', trigger: 'blur' }],
  type: [{ required: true, message: '请选择指标类型', trigger: 'change' }],
  category: [{ required: true, message: '请选择指标分类', trigger: 'change' }],
  level: [{ required: true, message: '请选择指标级别', trigger: 'change' }]
}

const filteredData = computed(() => {
  return tableData.value.filter(item => {
    if (searchName.value && !item.name.includes(searchName.value)) return false
    if (searchType.value && item.type !== searchType.value) return false
    if (searchLevel.value && item.level !== searchLevel.value) return false
    return true
  })
})

const loadData = async () => {
  try {
    tableData.value = await api.get('/indicators')
  } catch (err) {
    console.error(err)
  }
}

const resetForm = () => {
  Object.assign(form, {
    id: '',
    name: '',
    type: 'quantitative',
    category: 'performance',
    level: 'company',
    weight: 10,
    max_score: 100,
    unit: '',
    scoring_standard: '',
    scoring_rule: '',
    description: '',
    status: 'active'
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
      await api.put(`/indicators/${form.id}`, form)
      ElMessage.success('修改成功')
    } else {
      await api.post('/indicators', form)
      ElMessage.success('新增成功')
    }
    dialogVisible.value = false
    loadData()
  } catch (err) {
    console.error(err)
  }
}

const handleToggleStatus = async (row) => {
  try {
    const newStatus = row.status === 'active' ? 'inactive' : 'active'
    await api.put(`/indicators/${row.id}`, { ...row, status: newStatus })
    ElMessage.success('状态更新成功')
    loadData()
  } catch (err) {
    console.error(err)
  }
}

const handleDelete = async (row) => {
  await ElMessageBox.confirm('确定要删除该指标吗？', '提示', { type: 'warning' })
  try {
    await api.delete(`/indicators/${row.id}`)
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
