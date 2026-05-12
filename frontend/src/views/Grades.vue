<template>
  <div class="content-card">
    <div class="table-actions">
      <el-button type="success" @click="handleAdd">新增等级</el-button>
    </div>
    <el-table :data="tableData" stripe border>
      <el-table-column prop="name" label="等级名称" width="150">
        <template #default="{ row }">
          <el-tag :type="getGradeType(row.name)" size="large">{{ row.name }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="分值区间" width="200">
        <template #default="{ row }">
          {{ row.min_score }} - {{ row.max_score }} 分
        </template>
      </el-table-column>
      <el-table-column prop="description" label="描述" min-width="300" />
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link @click="handleEdit(row)">编辑</el-button>
          <el-button type="danger" link @click="handleDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑等级' : '新增等级'" width="500px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
        <el-form-item label="等级名称" prop="name">
          <el-input v-model="form.name" placeholder="如：优秀、良好、合格、不合格" />
        </el-form-item>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="最低分值" prop="min_score">
              <el-input-number v-model="form.min_score" :min="0" :max="100" style="width: 100%;" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="最高分值" prop="max_score">
              <el-input-number v-model="form.max_score" :min="0" :max="100" style="width: 100%;" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="描述" prop="description">
          <el-input v-model="form.description" type="textarea" :rows="3" placeholder="请输入等级描述" />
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
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../utils/api'

const tableData = ref([])
const dialogVisible = ref(false)
const isEdit = ref(false)
const formRef = ref()

const form = reactive({
  id: '',
  name: '',
  min_score: 0,
  max_score: 100,
  description: ''
})

const rules = {
  name: [{ required: true, message: '请输入等级名称', trigger: 'blur' }],
  min_score: [{ required: true, message: '请输入最低分值', trigger: 'blur' }],
  max_score: [{ required: true, message: '请输入最高分值', trigger: 'blur' }]
}

const getGradeType = (name) => {
  const map = { '优秀': 'success', '良好': 'primary', '合格': 'warning', '不合格': 'danger' }
  return map[name] || 'info'
}

const loadData = async () => {
  try {
    tableData.value = await api.get('/grades')
  } catch (err) {
    console.error(err)
  }
}

const resetForm = () => {
  Object.assign(form, { id: '', name: '', min_score: 0, max_score: 100, description: '' })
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
  if (form.min_score > form.max_score) {
    ElMessage.warning('最低分值不能大于最高分值')
    return
  }
  try {
    if (isEdit.value) {
      await api.put(`/grades/${form.id}`, form)
      ElMessage.success('修改成功')
    } else {
      await api.post('/grades', form)
      ElMessage.success('新增成功')
    }
    dialogVisible.value = false
    loadData()
  } catch (err) {
    console.error(err)
  }
}

const handleDelete = async (row) => {
  await ElMessageBox.confirm('确定要删除该绩效等级吗？', '提示', { type: 'warning' })
  try {
    await api.delete(`/grades/${row.id}`)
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
