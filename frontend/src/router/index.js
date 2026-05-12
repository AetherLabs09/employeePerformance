import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '../stores/user'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/Login.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/',
    component: () => import('../layouts/MainLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        redirect: '/dashboard'
      },
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('../views/Dashboard.vue'),
        meta: { title: '工作台' }
      },
      {
        path: 'indicators',
        name: 'Indicators',
        component: () => import('../views/Indicators.vue'),
        meta: { title: '绩效指标库' }
      },
      {
        path: 'templates',
        name: 'Templates',
        component: () => import('../views/Templates.vue'),
        meta: { title: '岗位绩效模板' }
      },
      {
        path: 'cycles',
        name: 'Cycles',
        component: () => import('../views/Cycles.vue'),
        meta: { title: '考核周期管理' }
      },
      {
        path: 'plans',
        name: 'Plans',
        component: () => import('../views/Plans.vue'),
        meta: { title: '绩效考核方案' }
      },
      {
        path: 'self-assessment',
        name: 'SelfAssessment',
        component: () => import('../views/SelfAssessment.vue'),
        meta: { title: '员工自评' }
      },
      {
        path: 'superior-assessment',
        name: 'SuperiorAssessment',
        component: () => import('../views/SuperiorAssessment.vue'),
        meta: { title: '上级考评' }
      },
      {
        path: 'results',
        name: 'Results',
        component: () => import('../views/Results.vue'),
        meta: { title: '绩效结果' }
      },
      {
        path: 'grades',
        name: 'Grades',
        component: () => import('../views/Grades.vue'),
        meta: { title: '绩效等级设置' }
      },
      {
        path: 'users',
        name: 'Users',
        component: () => import('../views/Users.vue'),
        meta: { title: '用户管理' }
      },
      {
        path: 'departments',
        name: 'Departments',
        component: () => import('../views/Departments.vue'),
        meta: { title: '部门管理' }
      }
    ]
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to, from, next) => {
  const userStore = useUserStore()
  if (to.meta.requiresAuth !== false && !userStore.user) {
    next('/login')
  } else if (to.path === '/login' && userStore.user) {
    next('/dashboard')
  } else {
    next()
  }
})

export default router
