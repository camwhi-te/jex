import { Navigate, Route, Routes } from 'react-router-dom';
import { LinkIcon, PaintBrushIcon, ShieldExclamationIcon } from '@heroicons/react/24/outline';
import type { ComponentType } from 'react';

import { useStoreState } from '@/state/hooks';
import { NotFound } from '@/elements/ScreenBlock';
import AdminContentBlock from '@/elements/AdminContentBlock';
import AdminPermissionRoute from '@/elements/AdminPermissionRoute';
import { hasAdminPermission } from '@/plugins/adminPermissions';
import { SubNavigation, SubNavigationLink } from '@admin/SubNavigation';
import ThemeContainer from '@admin/modules/theme/ThemeContainer';
import LinksContainer from '@admin/modules/links/LinksContainer';
import AlertContainer from '@admin/modules/alert/AlertContainer';

interface Tab {
    path: string;
    name: string;
    icon: ComponentType;
    permission: string;
    component: ComponentType;
}

const tabs: Tab[] = [
    { path: '', name: 'Theme', icon: PaintBrushIcon, permission: 'theme.read', component: ThemeContainer },
    { path: 'links', name: 'Links', icon: LinkIcon, permission: 'links.read', component: LinksContainer },
    {
        path: 'alerts',
        name: 'Alerts',
        icon: ShieldExclamationIcon,
        permission: 'alerts.read',
        component: AlertContainer,
    },
];

export default () => {
    const adminPermissions = useStoreState(state => state.user.data!.adminPermissions);
    const visible = tabs.filter(tab => hasAdminPermission(adminPermissions, tab.permission));

    // Admins without access to the theme still land on the first tab they can see.
    const fallback = visible.find(tab => tab.path !== '');

    return (
        <AdminContentBlock title={'Appearance'}>
            <div className={'w-full flex flex-row items-center mb-8'}>
                <div className={'flex flex-col flex-shrink'} style={{ minWidth: '0' }}>
                    <h2 className={'text-2xl text-neutral-50 font-header font-medium'}>Appearance</h2>
                    <p
                        className={
                            'hidden lg:block text-base text-neutral-400 whitespace-nowrap overflow-ellipsis overflow-hidden'
                        }
                    >
                        Customise the theme, links and alerts shown to your users.
                    </p>
                </div>
            </div>
            <SubNavigation>
                {visible.map(tab => (
                    <SubNavigationLink
                        key={tab.path}
                        to={`/admin/appearance/${tab.path}`.replace(/\/$/, '')}
                        name={tab.name}
                        icon={tab.icon}
                        base={tab.path === ''}
                    />
                ))}
            </SubNavigation>
            <Routes>
                {tabs.map(({ path, permission, component: Component }) => (
                    <Route
                        key={path}
                        path={`/${path}`}
                        element={
                            path === '' && fallback && !hasAdminPermission(adminPermissions, permission) ? (
                                <Navigate to={`/admin/appearance/${fallback.path}`} replace />
                            ) : (
                                <AdminPermissionRoute permission={permission}>
                                    <Component />
                                </AdminPermissionRoute>
                            )
                        }
                    />
                ))}
                <Route path={'/*'} element={<NotFound />} />
            </Routes>
        </AdminContentBlock>
    );
};
