import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider, Layout, Menu, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { ApolloProvider } from '@apollo/client';
import { TRPCProvider } from './utils/trpc';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import TopicsPage from './pages/TopicsPage';
import ReportsPage from './pages/ReportsPage';
import CollectionsPage from './pages/CollectionsPage';
import SettingsPage from './pages/SettingsPage';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import './App.css';

const { Header, Sider, Content } = Layout;

const AppLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [current, setCurrent] = useState('dashboard');

  const menuItems = [
    { key: 'dashboard', label: '控制台' },
    { key: 'topics', label: '主题管理' },
    { key: 'reports', label: '简报管理' },
    { key: 'collections', label: '专题库' },
    { key: 'settings', label: '系统设置' },
  ];

  const { token: { colorBgContainer, borderRadiusLG } } = theme.useToken();

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed}>
        <div className="logo" />
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[current]}
          items={menuItems}
          onClick={({ key }) => {
            setCurrent(key);
            window.location.href = `/${key}`;
          }}
        />
      </Sider>
      <Layout>
        <Header style={{ padding: 0, background: colorBgContainer }}>
          <div style={{ float: 'right', marginRight: 20 }}>
            {user?.name} (<a onClick={logout}>退出</a>)
          </div>
        </Header>
        <Content style={{ margin: '16px' }}>
          <div style={{ padding: 24, minHeight: 360, background: colorBgContainer, borderRadius: borderRadiusLG }}>
            <Routes>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/topics/*" element={<TopicsPage />} />
              <Route path="/reports/*" element={<ReportsPage />} />
              <Route path="/collections/*" element={<CollectionsPage />} />
              <Route path="/settings/*" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/dashboard" />} />
            </Routes>
          </div>
        </Content>
      </Layout>
    </Layout>
  );
};

const App: React.FC = () => {
  return (
    <ConfigProvider locale={zhCN}>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/*" element={<AppLayout />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ConfigProvider>
  );
};

export default App;
