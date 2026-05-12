<template>
  <div class="content-card">
    <div class="search-bar">
      <el-input v-model="searchName" placeholder="模板名称" style="width: 200px;" clearable />
      <el-button type="primary" @click="loadData">查询</el-button>
      <el-button type="success" @click="handleAdd">新增模板</el-button>
    </div>
    <el-table :data="filteredData" stripe border>
      <el-table-column prop="name" label="模板名称" min-width="150" />
      <el-table-column prop="position" label="适用岗位" width="120" />
      <el-table-column prop="level" label="职级" width="100" />
      <el-table-column prop="business_line" label="业务线" width="120" />
      <el-table-column prop="description" label="描述" min-width="200" show-overflow-tooltip />
      <el-table-column prop="status" label="状态" width="80">
        <template #default="{ row }">
          <el-tag :type="row.status === 'active' ? 'success' : 'info'">
            {{ row.status === 'active' ? '启用' : '停用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="200" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link @click="handleView(row)">查看</el-button>
          <el-button type="primary" link @click="handleEdit(row)">编辑</el-button>
          <el-button type="danger" link @click="handleDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑模板' : '新增模板'" width="800px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="模板名称" prop="name">
              <el-input v-model="form.name" placeholder="请输入模板名称" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="适用岗位" prop="position">
              <el-input v-model="form.position" placeholder="请输入适用岗位" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="职级" prop="level">
              <el-select v-model="form.level" style="width: 100%;">
                <el-option label="初级" value="junior" />
                <el-option label="中级" value="middle" />
                <el-option label="高级" value="senior" />
                <el-option label="专家" value="expert" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="业务线" prop="business_line">
              <el-input v-model="form.business_line" placeholder="请输入业务线" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="描述" prop="description">
          <el-input v-model="form.description" type="textarea" :rows="2" placeholder="请输入模板描述" />
        </el-form-item>
        <el-form-item label="考核指标" required>
          <div style="margin-bottom: 10px;">
            <el-button type="primary" size="small" @click="addIndicator">添加指标</el-button>
          </div>
          <el-table :data="form.indicators" border size="small" v-if="form.indicators.length > 0">
            <el-table-column label="指标" min-width="200">
              <template #default="{ row, $index }">
                <el-select v-model="row.indicator_id" style="width: 100%;" @change="onIndicatorChange($index, row.indicator_id)">
                  <el-option v-for="ind in indicators" :key="ind.id" :label="ind.name" :value="ind.id" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="权重(%)" width="150">
              <template #default="{ row }">
                <el-input-number v-model="row.weight" :min="0" :max="100" size="small" style="width: 100%;" />
              </template>
            </el-table-column>
            <el-table-column label="操作" width="80">
              <template #default="{ $index }">
                <el-button type="danger" link size="small" @click="removeIndicator($index)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-empty v-else description="暂无指标" :image-size="60" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="viewDialogVisible" title="模板详情" width="700px">
      <el-descriptions :column="2" border>
        <el-descriptions-item label="模板名称">{{ viewData.name }}</el-descriptions-item>
        <el-descriptions-item label="适用岗位">{{ viewData.position }}</el-descriptions-item>
        <el-descriptions-item label="职级">{{ viewData.level }}</el-descriptions-item>
        <el-descriptions-item label="业务线">{{ viewData.business_line }}</el-descriptions-item>
        <el-descriptions-item label="描述" :span="2">{{ viewData.description }}</el-descriptions-item>
      </el-descriptions>
      <h4 style="margin: 20px 0 10px;">考核指标</h4>
      <el-table :data="viewData.indicators || []" border size="small">
        <el-table-column prop="name" label="指标名称" />
        <el-table-column prop="type" label="类型" width="80">
          <template #default="{ row }">{{ row.type === 'quantitative' ? '定量' : '定性' }}</template>
        </el-table-column>
        <el-table-column prop="weight" label="权重(%)" width="100" />
        <el-table-column prop="max_score" label="满分" width="80" />
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../utils/api'

const searchName = ref('')
const tableData = ref([])
const indicators = ref([])
const dialogVisible = ref(false)
const viewDialogVisible = ref(false)
const isEdit = ref(false)
const formRef = ref()
const viewData = ref({})

const form = reactive({
  id: '',
  name: '',
  position: '',
  level: '',
  business_line: '',
  description: '',
  status: 'active',
  indicators: []
})

const rules = {
  name: [{ required: true, message: '请输入模板名称', trigger: 'blur' }],
  position: [{ required: true, message: '请输入适用岗位', trigger: 'blur' }]
}

const filteredData = computed(() => {
  if (!searchName.value) return tableData.value
  return tableData.value.filter(item => item.name.includes(searchName.value))
})

const loadData = async () => {
  try {
    tableData.value = await api.get('/templates')
  } catch (err) {
    console.error(err)
  }
}

const loadIndicators = async () => {
  try {
    indicators.value = await api.get('/indicators')
  } catch (err) {
    console.error(err)
  }
}

const resetForm = () => {
  Object.assign(form, {
    id: '',
    name: '',
    position: '',
    level: '',
    business_line: '',
    description: '',
    status: 'active',
    indicators: []
  })
}

const handleAdd = () => {
  resetForm()
  isEdit.value = false
  dialogVisible.value = true
}

const handleEdit = async (row) => {
  try {
    const detail = await api.get(`/templates/${row.id}`)
    Object.assign(form, {
      id: detail.id,
      name: detail.name,
      position: detail.position,
      level: detail.level,
      business_line: detail.business_line,
      description: detail.description,
      status: detail.status,
      indicators: (detail.indicators || []).map(ind => ({
        indicator_id: ind.indicator_id,
        weight: ind.weight,
        name: ind.name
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
    viewData.value = await api.get(`/templates/${row.id}`)
    viewDialogVisible.value = true
  } catch (err) {
    console.error(err)
  }
}

const handleSubmit = async () => {
  await formRef.value.validate()
  if (form.indicators.length === 0) {
    ElMessage.warning('请至少添加一个考核指标')
    return
  }
  try {
    if (isEdit.value) {
      await api.put(`/templates/${form.id}`, form)
      ElMessage.success('修改成功')
    } else {
      await api.post('/templates', form)
      ElMessage.success('新增成功')
    }
    dialogVisible.value = false
    loadData()
  } catch (err) {
    console.error(err)
  }
}

const handleDelete = async (row) => {
  await ElMessageBox.confirm('确定要删除该模板吗？', '提示', { type: 'warning' })
  try {
    await api.delete(`/templates/${row.id}`)
    ElMessage.success('删除成功')
    loadData()
  } catch (err) {
    console.error(err)
  }
}

const addIndicator = () => {
  form.indicators.push({ indicator_id: '', weight: 10 })
}

const removeIndicator = (index) => {
  form.indicators.splice(index, 1)
}

const onIndicatorChange = (index, id) => {
  const ind = indicators.value.find(i => i.id === id)
  if (ind) {
    form.indicators[index].name = ind.name
  }
}

onMounted(() => {
  loadData()
  loadIndicators()
})
</script>
