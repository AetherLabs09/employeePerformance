<template>
  <div class="content-card">
    <div class="search-bar">
      <el-input v-model="searchName" placeholder="姓名/用户名" style="width: 150px;" clearable />
      <el-select v-model="searchRole" placeholder="角色" clearable style="width: 120px;">
        <el-option label="管理员" value="admin" />
        <el-option label="部门主管" value="manager" />
        <el-option label="普通员工" value="employee" />
      </el-select>
      <el-button type="primary" @click="loadData">查询</el-button>
      <el-button type="success" @click="handleAdd">新增用户</el-button>
    </div>
    <el-table :data="filteredData" stripe border>
      <el-table-column prop="username" label="用户名" width="120" />
      <el-table-column prop="name" label="姓名" width="100" />
      <el-table-column prop="department_name" label="部门" width="120" />
      <el-table-column prop="position" label="岗位" width="100" />
      <el-table-column prop="role" label="角色" width="100">
        <template #default="{ row }">
          <el-tag :type="roleMap[row.role]?.type || 'info'">{{ roleMap[row.role]?.label || row.role }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="superior_name" label="直属上级" width="100" />
      <el-table-column prop="created_at" label="创建时间" width="160">
        <template #default="{ row }">
          {{ row.created_at ? new Date(row.created_at).toLocaleString() : '-' }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link @click="handleEdit(row)">编辑</el-button>
          <el-button type="danger" link @click="handleDelete(row)" v-if="row.username !== 'admin'">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑用户' : '新增用户'" width="550px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
        <el-form-item label="用户名" prop="username">
          <el-input v-model="form.username" placeholder="请输入用户名" :disabled="isEdit" />
        </el-form-item>
        <el-form-item label="姓名" prop="name">
          <el-input v-model="form.name" placeholder="请输入姓名" />
        </el-form-item>
        <el-form-item label="密码" prop="password" v-if="!isEdit">
          <el-input v-model="form.password" type="password" placeholder="请输入密码" show-password />
        </el-form-item>
        <el-form-item label="重置密码" prop="password" v-else>
          <el-input v-model="form.password" type="password" placeholder="留空则不修改" show-password />
        </el-form-item>
        <el-form-item label="部门" prop="department_id">
          <el-select v-model="form.department_id" style="width: 100%;" clearable>
            <el-option v-for="d in departments" :key="d.id" :label="d.name" :value="d.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="岗位" prop="position">
          <el-input v-model="form.position" placeholder="请输入岗位" />
        </el-form-item>
        <el-form-item label="角色" prop="role">
          <el-select v-model="form.role" style="width: 100%;">
            <el-option label="管理员" value="admin" />
            <el-option label="部门主管" value="manager" />
            <el-option label="普通员工" value="employee" />
          </el-select>
        </el-form-item>
        <el-form-item label="直属上级" prop="superior_id">
          <el-select v-model="form.superior_id" style="width: 100%;" clearable filterable>
            <el-option v-for="u in managers" :key="u.id" :label="u.name" :value="u.id" />
          </el-select>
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
const searchRole = ref('')
const tableData = ref([])
const departments = ref([])
const dialogVisible = ref(false)
const isEdit = ref(false)
const formRef = ref()

const roleMap = {
  admin: { label: '管理员', type: 'danger' },
  manager: { label: '部门主管', type: 'warning' },
  employee: { label: '普通员工', type: 'info' }
}

const form = reactive({
  id: '',
  username: '',
  password: '',
  name: '',
  department_id: '',
  position: '',
  role: 'employee',
  superior_id: ''
})

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  name: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

const filteredData = computed(() => {
  return tableData.value.filter(item => {
    if (searchName.value && !item.name.includes(searchName.value) && !item.username.includes(searchName.value)) return false
    if (searchRole.value && item.role !== searchRole.value) return false
    return true
  })
})

const managers = computed(() => {
  return tableData.value.filter(u => u.role === 'admin' || u.role === 'manager')
})

const loadData = async () => {
  try {
    tableData.value = await api.get('/users')
  } catch (err) {
    console.error(err)
  }
}

const loadDepartments = async () => {
  try {
    departments.value = await api.get('/departments')
  } catch (err) {
    console.error(err)
  }
}

const resetForm = () => {
  Object.assign(form, {
    id: '',
    username: '',
    password: '',
    name: '',
    department_id: '',
    position: '',
    role: 'employee',
    superior_id: ''
  })
}

const handleAdd = () => {
  resetForm()
  isEdit.value = false
  dialogVisible.value = true
}

const handleEdit = (row) => {
  Object.assign(form, {
    id: row.id,
    username: row.username,
    password: '',
    name: row.name,
    department_id: row.department_id || '',
    position: row.position || '',
    role: row.role,
    superior_id: row.superior_id || ''
  })
  isEdit.value = true
  dialogVisible.value = true
}

const handleSubmit = async () => {
  await formRef.value.validate()
  try {
    if (isEdit.value) {
      await api.put(`/users/${form.id}`, form)
      ElMessage.success('修改成功')
    } else {
      await api.post('/users', form)
      ElMessage.success('新增成功')
    }
    dialogVisible.value = false
    loadData()
  } catch (err) {
    console.error(err)
  }
}

const handleDelete = async (row) => {
  await ElMessageBox.confirm('确定要删除该用户吗？', '提示', { type: 'warning' })
  try {
    await api.delete(`/users/${row.id}`)
    ElMessage.success('删除成功')
    loadData()
  } catch (err) {
    console.error(err)
  }
}

onMounted(() => {
  loadData()
  loadDepartments()
})
</script>
