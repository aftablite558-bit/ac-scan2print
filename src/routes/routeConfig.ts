/**
 * Authoritative AC Scan2Print Route Registry (24 Architecture Routes + Admin Login)
 * Authority: Architecture MD §3.1–§3.3; Phase 01 P1-DEC-02 & P1-DEC-03; Phase 02 RL-01
 *
 * Strictly enforced boundaries:
 * - Zero payment, checkout, UPI, or UTR routes.
 * - Zero Staff role or multi-role routes (One Super Admin only).
 * - Zero customer printer-selection routes.
 */

export type RouteSurfaceGroup = 'public' | 'portal' | 'admin' | 'admin-auth';

export interface RouteDefinition {
  id: string;
  path: string;
  title: string;
  group: RouteSurfaceGroup;
  phaseImplemented: string;
  description: string;
  inTopNavbar?: boolean;
  requiresWebGLOptional?: boolean;
}

export const PUBLIC_ROUTES: readonly RouteDefinition[] = [
  {
    id: 'pub-home',
    path: '/',
    title: 'Home',
    group: 'public',
    phaseImplemented: 'Phase 06',
    description:
      'Service overview, optional 3D hero showcase boundary, and direct Quick Print CTA.',
    inTopNavbar: true,
    requiresWebGLOptional: true,
  },
  {
    id: 'pub-features',
    path: '/features',
    title: 'Features',
    group: 'public',
    phaseImplemented: 'Phase 06',
    description:
      'QR entry, server validation, print options, auto-routing, and automatic post-print purge.',
    inTopNavbar: true,
  },
  {
    id: 'pub-how-it-works',
    path: '/how-it-works',
    title: 'How It Works',
    group: 'public',
    phaseImplemented: 'Phase 06',
    description: 'Four-step Scan QR, Upload, Set Options, and Print timeline.',
    inTopNavbar: true,
  },
  {
    id: 'pub-pricing',
    path: '/pricing',
    title: 'Pricing',
    group: 'public',
    phaseImplemented: 'Phase 06',
    description:
      'Configurable sheet rates and print-charge reference calculator (no payment workflow).',
    inTopNavbar: true,
  },
  {
    id: 'pub-demo',
    path: '/demo',
    title: 'Demo',
    group: 'public',
    phaseImplemented: 'Phase 06',
    description:
      'Sample walkthrough using clearly labelled non-production demo data.',
    inTopNavbar: false,
  },
  {
    id: 'pub-about',
    path: '/about',
    title: 'About',
    group: 'public',
    phaseImplemented: 'Phase 06',
    description: 'Aman Computer background and document privacy commitments.',
    inTopNavbar: true,
  },
  {
    id: 'pub-support',
    path: '/support',
    title: 'Support',
    group: 'public',
    phaseImplemented: 'Phase 06',
    description:
      'Supported PDF/JPG/PNG rules, quote FAQs, error guidance, and counter pickup details.',
    inTopNavbar: true,
  },
  {
    id: 'pub-contact',
    path: '/contact',
    title: 'Contact Us',
    group: 'public',
    phaseImplemented: 'Phase 06',
    description:
      'Shop hours and verified contact details (P1-DEC-10; Get Directions gated until verified Map URL).',
    inTopNavbar: false,
  },
];

export const PORTAL_ROUTES: readonly RouteDefinition[] = [
  {
    id: 'cus-upload',
    path: '/quick-print',
    title: 'Quick Print',
    group: 'portal',
    phaseImplemented: 'Phase 07',
    description:
      'Guest QR landing and multi-file PDF/JPG/PNG upload with server validation.',
  },
  {
    id: 'cus-configure',
    path: '/quick-print/configure',
    title: 'Print Setup',
    group: 'portal',
    phaseImplemented: 'Phase 07',
    description:
      'Dynamic paper size, B&W/Colour, Single/Duplex, copies (max 50), and live exact-paise quote.',
  },
  {
    id: 'cus-review',
    path: '/quick-print/review',
    title: 'Review & Submit',
    group: 'portal',
    phaseImplemented: 'Phase 07',
    description:
      'Order summary, optional Name/Phone, auto-delete notice, and idempotent order submission.',
  },
  {
    id: 'cus-order-status',
    path: '/order/:publicToken',
    title: 'Order Status',
    group: 'portal',
    phaseImplemented: 'Phase 14',
    description:
      'Token-gated persisted print progression, separate collection status, and purge verification.',
  },
];

export const ADMIN_AUTH_ROUTE: RouteDefinition = {
  id: 'adm-login',
  path: '/admin/login',
  title: 'Super Admin Sign In',
  group: 'admin-auth',
  phaseImplemented: 'Phase 05',
  description:
    'Firebase email/password sign-in verified server-side for the single Super Admin.',
};

export const ADMIN_ROUTES: readonly RouteDefinition[] = [
  {
    id: 'adm-dashboard',
    path: '/admin',
    title: 'Dashboard',
    group: 'admin',
    phaseImplemented: 'Phase 09',
    description:
      'Real-time operational KPIs, live print queue, and Bridge/QZ/printer availability.',
  },
  {
    id: 'adm-orders',
    path: '/admin/orders',
    title: 'Print Orders',
    group: 'admin',
    phaseImplemented: 'Phase 09',
    description:
      'Order search, rule decision view, safe retry, audited reprint, and collection marking.',
  },
  {
    id: 'adm-customers',
    path: '/admin/customers',
    title: 'Optional Customer Details',
    group: 'admin',
    phaseImplemented: 'Phase 09',
    description:
      'Voluntarily submitted customer names/phones linked to orders (guest flow preserved).',
  },
  {
    id: 'adm-files',
    path: '/admin/files',
    title: 'Deletion Exceptions',
    group: 'admin',
    phaseImplemented: 'Phase 09',
    description:
      'Exception-only purge queue monitor and retries (never a routine file archive).',
  },
  {
    id: 'adm-printers',
    path: '/admin/printers',
    title: 'Printer Management',
    group: 'admin',
    phaseImplemented: 'Phase 10',
    description:
      'Automatic Windows printer discovery, capability verification, and deterministic routing rules.',
  },
  {
    id: 'adm-print-system',
    path: '/admin/print-system',
    title: 'QZ Tray & Local Bridge',
    group: 'admin',
    phaseImplemented: 'Phase 11',
    description:
      'One-time device pairing, device revocation, heartbeat telemetry, and QZ diagnostics.',
  },
  {
    id: 'adm-pricing',
    path: '/admin/pricing',
    title: 'Pricing Management',
    group: 'admin',
    phaseImplemented: 'Phase 09',
    description:
      'Exact-paise per-physical-sheet rate rules and server quote formula preview.',
  },
  {
    id: 'adm-qr-codes',
    path: '/admin/qr-codes',
    title: 'QR Management',
    group: 'admin',
    phaseImplemented: 'Phase 09',
    description:
      'Generate, download, and manage shop QR codes pointing strictly to /quick-print.',
  },
  {
    id: 'adm-reports',
    path: '/admin/reports',
    title: 'Reports & Analytics',
    group: 'admin',
    phaseImplemented: 'Phase 09',
    description:
      'Order volume, failure/reconciliation metrics, deletion rate, and quote reference totals.',
  },
  {
    id: 'adm-notifications',
    path: '/admin/notifications',
    title: 'Notifications',
    group: 'admin',
    phaseImplemented: 'Phase 14',
    description:
      'Operational alerts for offline printers, Bridge disconnects, stalled queues, and purge errors.',
  },
  {
    id: 'adm-settings',
    path: '/admin/settings',
    title: 'Settings & Activity Logs',
    group: 'admin',
    phaseImplemented: 'Phase 09',
    description:
      'Shop limits, retention rules, security config, and immutable Super Admin audit trail.',
  },
];

export const ALL_APPROVED_ROUTES: readonly RouteDefinition[] = [
  ...PUBLIC_ROUTES,
  ...PORTAL_ROUTES,
  ADMIN_AUTH_ROUTE,
  ...ADMIN_ROUTES,
];
