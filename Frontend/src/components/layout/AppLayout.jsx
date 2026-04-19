import { useState } from 'react';
import { Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  Box, Drawer, AppBar, Toolbar, Typography, List, ListItem,
  ListItemButton, ListItemIcon, ListItemText, IconButton,
  Avatar, Menu, MenuItem, Divider, Tooltip, Badge, useMediaQuery,
} from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import {
  Dashboard as DashboardIcon,
  Apartment as PropertyIcon,
  MeetingRoom as UnitIcon,
  People as TenantIcon,
  Description as LeaseIcon,
  Receipt as InvoiceIcon,
  AccountBalance as PaymentIcon,
  Build as MaintenanceIcon,
  FolderOpen as DocumentIcon,
  Menu as MenuIcon,
  NotificationsNone as BellIcon,
  LogoutOutlined as LogoutIcon,
  PersonOutline as ProfileIcon,
} from '@mui/icons-material';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';


const DRAWER_WIDTH = 220;

const NAV_ITEMS = [
  { label: 'Dashboard',   icon: DashboardIcon,    path: '/' },
  { label: 'Properties',  icon: PropertyIcon,     path: '/properties' },
  { label: 'Tenants',     icon: TenantIcon,       path: '/tenants' },
  { label: 'Leases',      icon: LeaseIcon,        path: '/leases' },
  { label: 'Invoices',    icon: InvoiceIcon,      path: '/invoices' },
  { label: 'Payments',    icon: PaymentIcon,      path: '/payments' },
  { label: 'Maintenance', icon: MaintenanceIcon,  path: '/maintenance' },
  { label: 'Documents',   icon: DocumentIcon,     path: '/documents' },
];

export default function AppLayout() {
  const theme      = useTheme();
  const isMobile   = useMediaQuery(theme.breakpoints.down('md'));
  const location   = useLocation();
  const navigate   = useNavigate();
  const { user, logout } = useAuth();
  const { success } = useToast();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl]     = useState(null);

  const handleLogout = () => {
    logout();
    success('Logged out successfully');
    navigate('/login');
  };

  const isActive = (path) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const DrawerContent = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Logo */}
      <Box sx={{ px: 2.5, py: 2.5, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Typography
          variant="h6"
          sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 800, fontSize: '0.95rem', letterSpacing: '-0.01em', color: 'text.primary' }}
        >
          OKOLOTZ
        </Typography>
        <Typography variant="caption" sx={{ color: 'text.secondary', letterSpacing: '0.08em' }}>
          MULTIBIZ CO. LTD
        </Typography>
      </Box>

      {/* Label */}
      <Box sx={{ px: 2.5, pt: 2.5, pb: 0.5 }}>
        <Typography variant="caption" sx={{ color: 'text.disabled', letterSpacing: '0.12em' }}>
          NAVIGATION
        </Typography>
      </Box>

      {/* Nav items */}
      <List sx={{ flex: 1, px: 1, py: 0.5 }}>
        {NAV_ITEMS.map(({ label, icon: Icon, path }) => {
          const active = isActive(path);
          return (
            <ListItem key={path} disablePadding sx={{ mb: 0.25 }}>
              <ListItemButton
                component={Link}
                to={path}
                selected={active}
                onClick={() => isMobile && setMobileOpen(false)}
              >
                <ListItemIcon>
                  <Icon sx={{ fontSize: 18 }} />
                </ListItemIcon>
                <ListItemText
                  primary={label}
                  primaryTypographyProps={{
                    fontSize: '0.82rem',
                    fontWeight: active ? 600 : 400,
                    fontFamily: '"DM Sans", sans-serif',
                  }}
                />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>

      {/* User section */}
      <Box sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.dark', fontSize: '0.75rem', fontFamily: '"Syne", sans-serif', fontWeight: 700 }}>
            {user?.name?.charAt(0) || 'A'}
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, color: 'text.primary', noWrap: true, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.name}
            </Typography>
            <Typography sx={{ fontSize: '0.68rem', color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {user?.role}
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* Sidebar — desktop */}
      {!isMobile && (
        <Drawer
          variant="permanent"
          sx={{
            width: DRAWER_WIDTH,
            flexShrink: 0,
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' },
          }}
        >
          <DrawerContent />
        </Drawer>
      )}

      {/* Sidebar — mobile */}
      {isMobile && (
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          sx={{ '& .MuiDrawer-paper': { width: DRAWER_WIDTH } }}
        >
          <DrawerContent />
        </Drawer>
      )}

      {/* Main content area */}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Top bar */}
        <AppBar position="sticky" elevation={0}>
          <Toolbar sx={{ gap: 1, minHeight: '56px !important' }}>
            {isMobile && (
              <IconButton size="small" onClick={() => setMobileOpen(true)}>
                <MenuIcon fontSize="small" />
              </IconButton>
            )}

            {/* Page title from nav */}
            <Typography
              sx={{ flex: 1, fontSize: '0.82rem', fontWeight: 600, color: 'text.secondary', letterSpacing: '0.06em', textTransform: 'uppercase' }}
            >
              {NAV_ITEMS.find((n) => isActive(n.path))?.label || 'Dashboard'}
            </Typography>

            {/* System status badge */}
            <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 0.75, px: 1.5, py: 0.5, borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
              <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#22A34C', boxShadow: '0 0 6px #22A34C' }} />
              <Typography sx={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#22A34C' }}>
                Operational
              </Typography>
            </Box>

            <Tooltip title="Notifications">
              <IconButton size="small">
                <Badge badgeContent={3} color="error" sx={{ '& .MuiBadge-badge': { fontSize: '0.6rem', height: 16, minWidth: 16 } }}>
                  <BellIcon fontSize="small" />
                </Badge>
              </IconButton>
            </Tooltip>

            <Tooltip title="Account">
              <IconButton size="small" onClick={(e) => setAnchorEl(e.currentTarget)}>
                <Avatar sx={{ width: 28, height: 28, bgcolor: 'primary.dark', fontSize: '0.7rem', fontWeight: 700 }}>
                  {user?.name?.charAt(0) || 'A'}
                </Avatar>
              </IconButton>
            </Tooltip>

            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={() => setAnchorEl(null)}
              PaperProps={{ sx: { minWidth: 180, mt: 0.5 } }}
            >
              <Box sx={{ px: 2, py: 1.5 }}>
                <Typography sx={{ fontSize: '0.85rem', fontWeight: 600 }}>{user?.name}</Typography>
                <Typography variant="body2" color="text.secondary">{user?.email}</Typography>
              </Box>
              <Divider />
              <MenuItem onClick={() => setAnchorEl(null)} sx={{ gap: 1.5, fontSize: '0.83rem' }}>
                <ProfileIcon fontSize="small" /> Profile
              </MenuItem>
              <MenuItem onClick={handleLogout} sx={{ gap: 1.5, fontSize: '0.83rem', color: 'error.light' }}>
                <LogoutIcon fontSize="small" /> Log out
              </MenuItem>
            </Menu>
          </Toolbar>
        </AppBar>

        {/* Page content */}
        <Box component="main" sx={{ flex: 1, p: { xs: 2, md: 3 }, overflow: 'auto' }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
}