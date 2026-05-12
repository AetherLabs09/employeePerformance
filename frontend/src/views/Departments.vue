<template>
  <div class="content-card">
    <div class="table-actions">
      <el-button type="success" @click="handleAdd">新增部门</el-button>
    </div>
    <el-table :data="tableData" stripe border row-key="id" default-expand-all>
      <el-table-column prop="name" label="部门名称" min-width="200" />
      <el-table-column prop="level" label="层级" width="100">
        <template #default="{ row }">
          <el-tag>{{ levelMap[row.level] || row.level }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="created_at" label="创建时间" width="160">
        <template #default="{ row }">
          {{ row.created_at ? new Date(row.created_at).toLocaleString() : '-' }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link @click="handleEdit(row)">编辑</el-button>
          <el-button type="danger" link @click="handleDelete(row)" v-if="row.level > 1">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑部门' : '新增部门'" width="450px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
        <el-form-item label="部门名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入部门名称" />
        </el-form-item>
        <el-form-item label="上级部门" prop="parent_id">
          <el-cascader
            v-model="form.parentPath"
            :options="departmentTree"
            :props="{ value: 'id', label: 'name', children: 'children', checkStrictly: true, emitPath: false }"
            placeholder="请选择上级部门"
            clearable
            style="width: 100%;"
            @change="onParentChange"
          />
        </el-form-item>
        <el-form-item label="层级" prop="level">
          <el-input-number v-model="form.level" :min="1" :max="5" style="width: 100%;" />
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

const tableData = ref([])
const dialogVisible = ref(false)
const isEdit = ref(false)
const formRef = ref()

const levelMap = { 1: '公司级', 2: '部门级', 3: '组级' }

const form = reactive({
  id: '',
  name: '',
  parent_id: '',
  level: 2,
  parentPath: []
})

const rules = {
  name: [{ required: true, message: '请输入部门名称', trigger: 'blur' }]
}

const departmentTree = computed(() => {
  const buildTree = (items, parentId = null) => {
    return items
      .filter(item => item.parent_id === parentId)
      .map(item => ({
        ...item,
        children: buildTree(items, item.id)
      }))
  }
  return buildTree(tableData.value)
})

const loadData = async () => {
  try {
    tableData.value = await api.get('/departments')
  } catch (err) {
    console.error(err)
  }
}

const resetForm = () => {
  Object.assign(form, { id: '', name: '', parent_id: '', level: 2, parentPath: [] })
}

const handleAdd = () => {
  resetForm()
  isEdit.value = false
  dialogVisible.value = true
}

const handleEdit = (row) => {
  Object.assign(form, {
    id: row.id,
    name: row.name,
    parent_id: row.parent_id || '',
    level: row.level,
    parentPath: row.parent_id ? [row.parent_id] : []
  })
  isEdit.value = true
  dialogVisible.value = true
}

const onParentChange = (val) => {
  form.parent_id = val || ''
  form.level = val ? 3 : 2
}

const handleSubmit = async () => {
  await formRef.value.validate()
  try {
    if (isEdit.value) {
      await api.put(`/departments/${form.id}`, form)
      ElMessage.success('修改成功')
    } else {
      await api.post('/departments', form)
      ElMessage.success('新增成功')
    }
    dialogVisible.value = false
    loadData()
  } catch (err) {
    console.error(err)
  }
}

const handleDelete = async (row) => {
  const hasChildren = tableData.value.some(d => d.parent_id === row.id)
  if (hasChildren) {
    ElMessage.warning('该部门下有子部门，无法删除')
    return
  }
  await ElMessageBox.confirm('确定要删除该部门吗？', '提示', { type: 'warning' })
  try {
    await api.delete(`/departments/${row.id}`)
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
