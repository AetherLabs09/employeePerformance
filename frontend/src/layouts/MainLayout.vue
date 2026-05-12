<template>
  <div class="layout-container">
    <div class="sidebar">
      <div class="sidebar-header">KPI管理系统</div>
      <el-menu
        :default-active="$route.path"
        router
        background-color="#304156"
        text-color="#bfcbd9"
        active-text-color="#409EFF"
      >
        <el-menu-item index="/dashboard">
          <el-icon><House /></el-icon>
          <span>工作台</span>
        </el-menu-item>
        <el-sub-menu index="1">
          <template #title>
            <el-icon><Setting /></el-icon>
            <span>指标管理</span>
          </template>
          <el-menu-item index="/indicators">绩效指标库</el-menu-item>
          <el-menu-item index="/templates">岗位绩效模板</el-menu-item>
          <el-menu-item index="/grades">绩效等级设置</el-menu-item>
        </el-sub-menu>
        <el-sub-menu index="2">
          <template #title>
            <el-icon><Calendar /></el-icon>
            <span>考核管理</span>
          </template>
          <el-menu-item index="/cycles">考核周期管理</el-menu-item>
          <el-menu-item index="/plans">绩效考核方案</el-menu-item>
        </el-sub-menu>
        <el-sub-menu index="3">
          <template #title>
            <el-icon><EditPen /></el-icon>
            <span>考评中心</span>
          </template>
          <el-menu-item index="/self-assessment">员工自评</el-menu-item>
          <el-menu-item index="/superior-assessment">上级考评</el-menu-item>
        </el-sub-menu>
        <el-menu-item index="/results">
          <el-icon><DataAnalysis /></el-icon>
          <span>绩效结果</span>
        </el-menu-item>
        <el-sub-menu index="4" v-if="userStore.user?.role === 'admin'">
          <template #title>
            <el-icon><User /></el-icon>
            <span>系统管理</span>
          </template>
          <el-menu-item index="/users">用户管理</el-menu-item>
          <el-menu-item index="/departments">部门管理</el-menu-item>
        </el-sub-menu>
      </el-menu>
    </div>
    <div class="main-container">
      <div class="header">
        <div class="page-title">{{ $route.meta.title || '工作台' }}</div>
        <div class="user-info">
          <el-dropdown>
            <span style="cursor: pointer; display: flex; align-items: center;">
              <el-icon><User /></el-icon>
              <span style="margin-left: 5px;">{{ userStore.user?.name }}</span>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item @click="handleLogout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </div>
      <div class="main-content">
        <router-view />
      </div>
    </div>
  </div>
</template>

<script setup>
import { useUserStore } from '../stores/user'
import { useRouter } from 'vue-router'

const userStore = useUserStore()
const router = useRouter()

const handleLogout = () => {
  userStore.logout()
  router.push('/login')
}
</script>
