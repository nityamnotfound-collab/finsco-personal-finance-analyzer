import { createContext, type ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Activity, AlertTriangle, ArrowDownLeft, ArrowUpRight, BarChart3, Bell, BrainCircuit,
  BriefcaseBusiness, CalendarDays, Check, ChevronDown, CircleDollarSign, Download,
  FileBarChart2, FileSpreadsheet, Filter, FolderOpen, Gauge, Landmark, LayoutDashboard,
  Menu, Monitor, Moon, Pencil, PieChart, Plus, RefreshCw, Search, Settings2, ShieldCheck, Sparkles, Sun,
  Trash2, TrendingDown, TrendingUp, Upload, Wallet, X, Zap,
} from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart,
  Pie, PieChart as RePieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { ClerkProvider, SignIn, SignUp, useClerk as useClerkOriginal, useUser as useUserOriginal } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import categoryModelData from '@/data/category-model.json';
import { Link, Redirect, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';

const queryClient = new QueryClient();
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const clerkPubKey = publishableKeyFromHost(window.location.hostname, import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

type ThemePreference = 'light' | 'dark' | 'system' | 'grayscale';
type ThemeContextValue = { theme: ThemePreference; setTheme: (theme: ThemePreference) => void };
const ThemeContext = createContext<ThemeContextValue | null>(null);

function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemePreference>(() => {
    try {
      const saved = localStorage.getItem('finsco-theme-preference');
      return saved === 'light' || saved === 'dark' || saved === 'system' || saved === 'grayscale' ? saved : 'system';
    } catch {
      return 'system';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    const systemPreference = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      root.classList.toggle('dark', theme === 'dark' || (theme === 'system' && systemPreference.matches));
      root.classList.toggle('grayscale', theme === 'grayscale');
    };

    applyTheme();
    try {
      localStorage.setItem('finsco-theme-preference', theme);
    } catch {
      // Theme still works for this session when browser storage is unavailable.
    }

    if (theme === 'system') {
      systemPreference.addEventListener('change', applyTheme);
      return () => systemPreference.removeEventListener('change', applyTheme);
    }
  }, [theme]);

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('Theme context is unavailable');
  return value;
}

// LOCAL DEMO MODE: Clerk authentication is disabled for local development.
// To restore Clerk later, remove this local hook block and use the original
// useUser/useClerk hooks, then restore ClerkProviderWithRoutes in App().
const LOCAL_DEMO_MODE = false;

function useUser() {
  if (LOCAL_DEMO_MODE) {
    return {
      user: {
        id: 'local-demo-user',
        firstName: 'Fin$co',
        fullName: 'Fin$co',
        username: 'demo',
        primaryEmailAddress: { emailAddress: 'demo@finsco.local' },
      },
      isLoaded: true,
      isSignedIn: true,
    } as const;
  }
  return useUserOriginal();
}

function useClerk() {
  if (LOCAL_DEMO_MODE) return { signOut: async () => {} } as const;
  return useClerkOriginal();
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/finsco-logo.png`,
    socialButtonsPlacement: 'bottom' as const,
    socialButtonsVariant: 'blockButton' as const,
  },
  variables: {
    colorPrimary: '#874536',
    colorForeground: '#25313a',
    colorMutedForeground: '#6f7678',
    colorBackground: '#fbf8f1',
    colorInput: '#fffdf9',
    colorInputForeground: '#25313a',
    colorDanger: '#b24f3f',
    colorNeutral: '#d9d1c4',
    fontFamily: 'Manrope, sans-serif',
    borderRadius: '8px',
  },
  elements: {
    rootBox: 'auth-clerk-root',
    cardBox: 'auth-card-box',
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: 'auth-header-title',
    headerSubtitle: 'auth-header-subtitle',
    socialButtonsBlockButtonText: 'auth-social-text',
    formFieldLabel: 'auth-form-label',
    footerActionLink: 'auth-footer-link',
    footerActionText: 'auth-footer-text',
    dividerText: 'auth-divider-text',
    identityPreviewEditButton: 'auth-edit-button',
    formFieldSuccessText: 'auth-success-text',
    alertText: 'auth-alert-text',
    logoBox: 'auth-logo-box',
    logoImage: 'auth-logo-image',
    socialButtonsBlockButton: 'auth-social-button auth-social-hidden',
    formButtonPrimary: 'auth-form-button',
    formFieldInput: 'auth-form-input',
    footerAction: 'auth-footer-action',
    dividerLine: 'auth-divider-line',
    alert: 'auth-alert',
    otpCodeFieldInput: 'auth-otp-input',
    formFieldRow: 'auth-form-row',
    main: 'auth-main',
  },
};

function stripBase(path: string) {
  return basePath && path.startsWith(basePath) ? path.slice(basePath.length) || '/' : path;
}

type TransactionType = 'Income' | 'Expense';
type Category = 'Food' | 'Shopping' | 'Transportation' | 'Bills' | 'Entertainment' | 'Healthcare' | 'Education' | 'Investment' | 'Rent' | 'Salary' | 'Other';
type Transaction = { id: string; date: string; description: string; amount: number; type: TransactionType; category: Category };
type Holding = { id: string; symbol: string; name: string; shares: number; purchasePrice: number; currentPrice: number };

const categories: Category[] = ['Food', 'Shopping', 'Transportation', 'Bills', 'Entertainment', 'Healthcare', 'Education', 'Investment', 'Rent', 'Salary', 'Other'];
const money = (value: number) => `₹${Math.abs(value).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const money2 = (value: number) => `₹${Math.abs(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const shortDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
const dateInput = (daysAgo = 0) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); return d.toISOString().slice(0, 10); };
const signed = (transaction: Transaction) => transaction.type === 'Income' ? transaction.amount : -transaction.amount;
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
function normalizeDescription(description: string) {
  return description.toLocaleLowerCase('en').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}
type CategoryModel = { classes: string[]; vocabulary: Record<string, number>; idf: number[]; weights: number[][]; intercepts: number[]; trainingExamples: number };
type CategoryPrediction = { category: Category; confidence: number; corrected: boolean };
const categoryModel = categoryModelData as CategoryModel;
function validCategoryCorrections(value: unknown): Record<string, Category> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([key, category]) => Boolean(key) && typeof category === 'string' && categories.includes(category as Category))) as Record<string, Category>;
}
function inferCategory(description: string, corrections: Record<string, Category> = {}): CategoryPrediction {
  const normalized = normalizeDescription(description);
  const correctedCategory = corrections[normalized];
  if (correctedCategory) return { category: correctedCategory, confidence: 100, corrected: true };
  const words = (description.toLocaleLowerCase('en').match(/[\p{L}\p{N}_]+/gu) || []).filter((word) => word.length >= 2);
  const terms = [...words, ...words.slice(1).map((word, index) => `${words[index]} ${word}`)];
  const counts = new Map<number, number>();
  for (const term of terms) {
    const feature = categoryModel.vocabulary[term];
    if (feature !== undefined) counts.set(feature, (counts.get(feature) || 0) + 1);
  }
  const sparse = [...counts.entries()].map(([feature, count]) => [feature, count * categoryModel.idf[feature]] as const);
  const norm = Math.sqrt(sparse.reduce((sum, [, value]) => sum + value * value, 0));
  if (!norm) return { category: 'Other', confidence: 0, corrected: false };
  const vector = sparse.map(([feature, value]) => [feature, value / norm] as const);
  const scores = categoryModel.classes.map((_, categoryIndex) => vector.reduce(
    (score, [feature, value]) => score + categoryModel.weights[categoryIndex][feature] * value,
    categoryModel.intercepts[categoryIndex],
  ));
  const maximum = Math.max(...scores);
  const exponentials = scores.map((score) => Math.exp(score - maximum));
  const total = exponentials.reduce((sum, value) => sum + value, 0);
  const probabilities = exponentials.map((value) => value / total);
  const bestIndex = probabilities.indexOf(Math.max(...probabilities));
  const confidence = Math.round(probabilities[bestIndex] * 100);
  return { category: confidence < 28 ? 'Other' : categoryModel.classes[bestIndex] as Category, confidence, corrected: false };
}
type DemoGroup = { category: Category; type: TransactionType; count: number; descriptions: string[]; min: number; max: number };
const demoGroups: DemoGroup[] = [
  { category: 'Food', type: 'Expense', count: 2, descriptions: ['Swiggy dinner delivery', 'Cafe coffee and pastry', 'Campus canteen lunch', 'Grocery market shop', 'Zomato family meal', 'Bakery breakfast'], min: 120, max: 2400 },
  { category: 'Shopping', type: 'Expense', count: 2, descriptions: ['Amazon headphones', 'Flipkart shoes', 'Bookstore backpack', 'Clothing store purchase', 'Home goods order', 'Electronics accessory'], min: 350, max: 12500 },
  { category: 'Transportation', type: 'Expense', count: 2, descriptions: ['Uber cab ride', 'Metro and bus pass', 'Petrol station refill', 'Auto rickshaw fare', 'Train ticket', 'Airport shuttle'], min: 45, max: 3200 },
  { category: 'Bills', type: 'Expense', count: 2, descriptions: ['Electricity monthly bill', 'Broadband internet bill', 'Mobile phone recharge', 'Water utility payment', 'Home gas bill', 'Streaming internet plan'], min: 180, max: 4200 },
  { category: 'Entertainment', type: 'Expense', count: 2, descriptions: ['Cinema movie tickets', 'Concert venue tickets', 'Video game subscription', 'Music streaming plan', 'Bowling night out'], min: 180, max: 3600 },
  { category: 'Healthcare', type: 'Expense', count: 2, descriptions: ['Pharmacy medicine purchase', 'Doctor consultation', 'Dental checkup', 'Health clinic visit', 'Prescription refill'], min: 200, max: 5200 },
  { category: 'Education', type: 'Expense', count: 2, descriptions: ['Online course tuition', 'College semester fee', 'Textbook purchase', 'Certification exam fee', 'School supplies'], min: 250, max: 14500 },
  { category: 'Investment', type: 'Expense', count: 2, descriptions: ['Mutual fund SIP', 'Index fund contribution', 'ETF investment transfer', 'Recurring deposit investment'], min: 500, max: 9500 },
  { category: 'Rent', type: 'Expense', count: 2, descriptions: ['Monthly apartment rent', 'Hostel accommodation fee', 'Room rent payment', 'Student housing rent', 'Landlord monthly rent'], min: 4500, max: 18500 },
  { category: 'Salary', type: 'Income', count: 4, descriptions: ['Monthly salary credit', 'Internship stipend deposit', 'Part time wages', 'Freelance invoice payment', 'Payroll deposit', 'Consulting income'], min: 6500, max: 42000 },
  { category: 'Other', type: 'Expense', count: 2, descriptions: ['ATM cash withdrawal', 'Money transfer to friend', 'General service fee', 'One time payment', 'Charitable donation'], min: 100, max: 5000 },
];

function randomInt(min: number, max: number) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function shuffled<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = randomInt(0, index);
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function createDemoTransactions(): Transaction[] {
  const usedOffsets = new Set<number>();
  const transactions = demoGroups.flatMap((group) => shuffled(group.descriptions).slice(0, group.count).map((description) => {
    let offset = randomInt(1, 180);
    while (usedOffsets.has(offset)) offset = randomInt(1, 180);
    usedOffsets.add(offset);
    return { id: uid(), date: dateInput(offset), description, amount: randomInt(group.min, group.max), type: group.type, category: group.category };
  }));
  return shuffled(transactions).sort((a, b) => b.date.localeCompare(a.date));
}

type DemoAsset = { symbol: string; name: string; basePrice: number };
const demoAssets: DemoAsset[] = [
  { symbol: 'INFY', name: 'Infosys Ltd.', basePrice: 1580 },
  { symbol: 'TCS', name: 'Tata Consultancy Services', basePrice: 3680 },
  { symbol: 'HDFCBANK', name: 'HDFC Bank Ltd.', basePrice: 1590 },
  { symbol: 'ITBEES', name: 'Nippon India ETF IT', basePrice: 38 },
  { symbol: 'RELIANCE', name: 'Reliance Industries Ltd.', basePrice: 1450 },
  { symbol: 'ICICIBANK', name: 'ICICI Bank Ltd.', basePrice: 1120 },
  { symbol: 'TATAMOTORS', name: 'Tata Motors Ltd.', basePrice: 720 },
  { symbol: 'GOLDBEES', name: 'Nippon India ETF Gold', basePrice: 62 },
];
function createDemoHoldings(): Holding[] {
  return shuffled(demoAssets).slice(0, 4).map((asset) => {
    const purchasePrice = Math.round(asset.basePrice * randomInt(82, 118) / 100 * 100) / 100;
    const currentPrice = Math.round(purchasePrice * randomInt(82, 124) / 100 * 100) / 100;
    return { id: uid(), symbol: asset.symbol, name: asset.name, shares: randomInt(2, 24), purchasePrice, currentPrice };
  });
}
type FinanceContextValue = {
  transactions: Transaction[];
  holdings: Holding[];
  addTransaction: (transaction: Omit<Transaction, 'id'>) => void;
  updateTransaction: (id: string, transaction: Omit<Transaction, 'id'>) => void;
  deleteTransaction: (id: string) => void;
  addHolding: (holding: Omit<Holding, 'id'>) => void;
  updateHolding: (id: string, holding: Omit<Holding, 'id'>) => void;
  deleteHolding: (id: string) => void;
  resetDemo: () => void;
  resetAllData: () => void;
  categoryCorrections: Record<string, Category>;
  saveCategoryCorrection: (description: string, category: Category) => void;
};

const FinanceContext = createContext<FinanceContextValue | null>(null);
function useFinance() {
  const value = useContext(FinanceContext);
  if (!value) throw new Error('Finance context is unavailable');
  return value;
}

function FinanceProvider({ children }: { children: ReactNode }) {
  const { user, isLoaded } = useUser();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [categoryCorrections, setCategoryCorrections] = useState<Record<string, Category>>({});
  const [loadedForUser, setLoadedForUser] = useState<string | null>(null);
  const userStorageKey = user?.id ? `:${user.id}` : '';
  useEffect(() => {
    if (!isLoaded || !user?.id) return;
    try {
      setTransactions(JSON.parse(localStorage.getItem(`finai-transactions-v2${userStorageKey}`) || 'null') || []);
      setHoldings(JSON.parse(localStorage.getItem(`finai-holdings-v2${userStorageKey}`) || 'null') || []);
      setCategoryCorrections(validCategoryCorrections(JSON.parse(localStorage.getItem(`finai-category-corrections-v1${userStorageKey}`) || '{}')));
    } catch {
      setTransactions([]);
      setHoldings([]);
      setCategoryCorrections({});
    }
    setLoadedForUser(user.id);
  }, [isLoaded, user?.id, userStorageKey]);
  useEffect(() => {
    if (loadedForUser !== user?.id) return;
    localStorage.setItem(`finai-transactions-v2${userStorageKey}`, JSON.stringify(transactions));
  }, [loadedForUser, transactions, user?.id, userStorageKey]);
  useEffect(() => {
    if (loadedForUser !== user?.id) return;
    localStorage.setItem(`finai-holdings-v2${userStorageKey}`, JSON.stringify(holdings));
  }, [loadedForUser, holdings, user?.id, userStorageKey]);
  useEffect(() => {
    if (loadedForUser !== user?.id) return;
    localStorage.setItem(`finai-category-corrections-v1${userStorageKey}`, JSON.stringify(categoryCorrections));
  }, [loadedForUser, categoryCorrections, user?.id, userStorageKey]);
  const value: FinanceContextValue = {
    transactions, holdings, categoryCorrections, saveCategoryCorrection: (description, category) => {
      const normalized = normalizeDescription(description);
      if (normalized) setCategoryCorrections((current) => ({ ...current, [normalized]: category }));
    },
    addTransaction: (transaction) => setTransactions((current) => [{ ...transaction, id: uid() }, ...current]),
    updateTransaction: (id, transaction) => setTransactions((current) => current.map((item) => item.id === id ? { ...transaction, id } : item)),
    deleteTransaction: (id) => setTransactions((current) => current.filter((item) => item.id !== id)),
    addHolding: (holding) => setHoldings((current) => [{ ...holding, id: uid() }, ...current]),
    updateHolding: (id, holding) => setHoldings((current) => current.map((item) => item.id === id ? { ...holding, id } : item)),
    deleteHolding: (id) => setHoldings((current) => current.filter((item) => item.id !== id)),
    resetDemo: () => { setTransactions(createDemoTransactions()); setHoldings(createDemoHoldings()); },
    resetAllData: () => {
      localStorage.removeItem(`finai-transactions-v2${userStorageKey}`);
      localStorage.removeItem(`finai-holdings-v2${userStorageKey}`);
      localStorage.removeItem(`finai-category-corrections-v1${userStorageKey}`);
      setCategoryCorrections({});
      setTransactions([]);
      setHoldings([]);
    },
  };
  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

const navItems = [
  { href: '/workspace', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/transactions', label: 'Add Transactions', icon: FileSpreadsheet },
  { href: '/analyzer', label: 'Expense Analyzer', icon: BarChart3 },
  { href: '/ai-analysis', label: 'AI / ML Analysis', icon: BrainCircuit },
  { href: '/portfolio', label: 'Stock Portfolio', icon: BriefcaseBusiness },
  { href: '/insights', label: 'Financial Insights', icon: Sparkles },
  { href: '/reports', label: 'Reports', icon: FileBarChart2 },
];

function Shell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const { signOut } = useClerk();
  const { user } = useUser();
  const { theme, setTheme } = useTheme();
  const { resetAllData } = useFinance();
  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor;
  const pageTitle = navItems.find((item) => item.href === location)?.label || 'Dashboard';
  const email = user?.primaryEmailAddress?.emailAddress || '';
  const displayName = user?.fullName || user?.username || 'Fin$co user';
  const initials = displayName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="brand"><span className="brand-wordmark" role="img" aria-label="Fin$co" /></div>
        <div className="nav-label">Your command center</div>
        <nav className="nav-list">
          {navItems.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={`nav-item ${location === href ? 'active' : ''}`} onClick={() => setMenuOpen(false)} data-testid={`link-nav-${label.toLowerCase().replaceAll(' ', '-')}`}>
              <Icon /><span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-foot">
          <div className="nav-label" style={{ padding: 0 }}>Local workspace</div>
          <div className="student-chip"><div className="avatar">{initials}</div><p><strong>{displayName}</strong><span>{email || 'Personal finance workspace'}</span></p></div>
          <button className="sidebar-signout" type="button" onClick={() => signOut({ redirectUrl: basePath || '/' })}>Sign out</button>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <button className="icon-button mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open navigation" data-testid="button-open-navigation"><Menu size={17} /></button>
            <div><div className="topbar-kicker">Fin$co / Workspace</div><div className="topbar-title">{pageTitle}</div></div>
          </div>
          <div className="topbar-actions">
            <label className="theme-control">
              <ThemeIcon size={14} aria-hidden="true" />
              <select
                className="theme-select"
                aria-label="Color theme"
                title="Choose light, dark, or system theme"
                value={theme}
                onChange={(event) => setTheme(event.target.value as ThemePreference)}
                data-testid="select-theme"
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="system">System</option>
                <option value="grayscale">Grayscale</option>
              </select>
            </label>
            <button className="btn btn-quiet btn-small" onClick={() => {
              const confirmed = window.confirm('Reset all financial data? This clears saved transactions and holdings from this browser, including imported CSV entries and demo data. This cannot be undone.');
              if (confirmed) {
                resetAllData();
                window.location.reload();
              }
            }} aria-label="Reset all financial data" title="Clear all saved transactions and holdings" data-testid="button-reset-data"><Trash2 size={13} /> Reset</button>
          </div>
        </header>
        {children}
        <SiteFooter className="workspace-site-footer" />
      </div>
    </div>
  );
}

function PageHead({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-head"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p className="subhead">{description}</p></div>{action}</div>;
}

function MetricCard({ label, value, foot, tone = '' }: { label: string; value: string; foot: string; tone?: string }) {
  return <div className="card stat-card" data-testid={`metric-${label.toLowerCase().replaceAll(' ', '-')}`}><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className={`stat-foot ${tone}`}>{foot}</div></div>;
}

function Dashboard() {
  const { transactions, holdings, resetDemo } = useFinance();
  const { user } = useUser();
  const displayName = user?.fullName || user?.username || 'there';
  const [toast, setToast] = useState('');
  const totalIncome = transactions.filter((t) => t.type === 'Income').reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = transactions.filter((t) => t.type === 'Expense').reduce((sum, t) => sum + t.amount, 0);
  const balance = totalIncome - totalExpense;
  const portfolioValue = holdings.reduce((sum, h) => sum + h.shares * h.currentPrice, 0);
  const months = useMemo(() => {
    const result: { month: string; income: number; expense: number; net: number }[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(); d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const monthItems = transactions.filter((t) => t.date.startsWith(key));
      const income = monthItems.filter((t) => t.type === 'Income').reduce((s, t) => s + t.amount, 0);
      const expense = monthItems.filter((t) => t.type === 'Expense').reduce((s, t) => s + t.amount, 0);
      result.push({ month: d.toLocaleDateString('en-IN', { month: 'short' }), income, expense, net: income - expense });
    }
    return result;
  }, [transactions]);
  const categoryData = useMemo(() => categories.map((category) => ({ name: category, value: transactions.filter((t) => t.category === category && t.type === 'Expense').reduce((s, t) => s + t.amount, 0) })).filter((item) => item.value > 0).sort((a, b) => b.value - a.value).slice(0, 5), [transactions]);
  const latest = [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const showToast = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2600); };
  if (transactions.length === 0) return <main className="page">
    <PageHead eyebrow="Your personal finance lab" title="Welcome to Fin$co" description="Understand your money with AI-powered financial analytics. Start with a single transaction, import a CSV, or load fictional demo data for a complete walkthrough." action={<Link href="/transactions" className="btn btn-primary" data-testid="link-add-transaction"><Plus size={15} /> Add transaction</Link>} />
    <section className="card welcome-card">
      <div className="welcome-orbit"><div className="orbit-dot dot-one" /><div className="orbit-dot dot-two" /><div className="orbit-core"><BrainCircuit size={30} /></div></div>
      <div className="welcome-copy"><div className="eyebrow">A clear view of what moves</div><h2>Turn everyday money decisions into a signal you can explain.</h2><p>Fin$co combines data preprocessing, visual analysis, NLP classification, and statistical anomaly detection in one local workspace. Your data stays in this browser.</p><div className="welcome-actions"><button className="btn btn-primary" onClick={() => { resetDemo(); showToast('Fictional demo data loaded'); }} data-testid="button-load-demo"><Sparkles size={14} /> Load demo data</button><Link href="/transactions" className="btn btn-quiet" data-testid="link-upload-csv"><Upload size={14} /> Upload CSV</Link></div><div className="welcome-meta"><span><ShieldCheck size={13} /> No bank credentials</span><span><Zap size={13} /> Updates instantly</span><span><BrainCircuit size={13} /> Explainable analysis</span></div></div>
    </section>
    {toast && <div className="toast"><Check size={15} />{toast}</div>}
  </main>;
  return <main className="page">
    <PageHead eyebrow={`${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long' })} · personal finance lab`} title={`Good morning, ${displayName}.`} description="Your money has a signal. Fin$co turns the daily noise into a clear view of what is moving, what is unusual, and what is worth your attention." action={<Link href="/transactions" className="btn btn-primary" data-testid="link-add-transaction"><Plus size={15} /> Add transaction</Link>} />
    <div className="stats-grid">
      <MetricCard label="Available balance" value={money(balance)} foot="Net across all tracked activity" tone="positive" />
      <MetricCard label="Income tracked" value={money(totalIncome)} foot={`${transactions.filter((t) => t.type === 'Income').length} deposits in the workspace`} />
      <MetricCard label="Outflow tracked" value={money(totalExpense)} foot={`Largest category: ${categoryData[0]?.name || '—'}`} />
      <MetricCard label="Portfolio value" value={money(portfolioValue)} foot={`${holdings.length} holdings · manual snapshot`} tone="positive" />
    </div>
    <div className="dashboard-grid">
      <section className="card wide">
        <div className="card-header"><div><h2>Cashflow, at a glance</h2><p>Income against expense across the last six months</p></div><span className="period-chip">6 month view</span></div>
        <div className="card-body"><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={months} margin={{ top: 10, right: 5, left: -20, bottom: 0 }}><defs><linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2f8c79" stopOpacity={.24} /><stop offset="100%" stopColor="#2f8c79" stopOpacity={0} /></linearGradient><linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#e9785f" stopOpacity={.18} /><stop offset="100%" stopColor="#e9785f" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="#e7e1d6" /><XAxis dataKey="month" axisLine={false} tickLine={false} /><YAxis axisLine={false} tickLine={false} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} /><Tooltip contentStyle={{ background: '#24343e', border: 0, borderRadius: 8, color: '#fbf7ed', fontSize: 11 }} formatter={(value: number) => [money(value), '']} /><Area type="monotone" dataKey="income" name="Income" stroke="#2f8c79" strokeWidth={2.5} fill="url(#incomeFill)" /><Area type="monotone" dataKey="expense" name="Expense" stroke="#e9785f" strokeWidth={2.2} fill="url(#expenseFill)" /></AreaChart></ResponsiveContainer></div></div>
      </section>
      <section className="card insight-card"><div className="card-body"><div className="eyebrow"><Sparkles size={12} style={{ verticalAlign: 'middle', marginRight: 5 }} /> Fin$co read</div><div className="insight-copy">{totalIncome > totalExpense ? 'You are building a healthy buffer this cycle.' : 'Your outflow is asking for a closer look this cycle.'}</div><div className="accent-line" /><p style={{ color: 'hsl(211 12% 74%)', fontSize: 11, lineHeight: 1.5, margin: '14px 0 0' }}>{categoryData[0] ? `${categoryData[0].name} leads spending at ${money(categoryData[0].value)}. Open the insights view for the full story.` : 'Add a few transactions and the pattern engine will start working.'}</p></div></section>
      <section className="card"><div className="card-header"><div><h2>Spending shape</h2><p>Where your money is going</p></div><Link href="/analyzer" className="tag teal" data-testid="link-view-analyzer">Explore</Link></div><div className="card-body"><div style={{ height: 135 }}><ResponsiveContainer width="100%" height="100%"><RePieChart><Pie data={categoryData} dataKey="value" innerRadius={39} outerRadius={59} paddingAngle={3} stroke="none">{categoryData.map((_, index) => <Cell key={index} fill={['#2f8c79', '#e9785f', '#d4a843', '#718b9a', '#a6b5a4'][index % 5]} />)}</Pie><Tooltip formatter={(value: number) => money(value)} contentStyle={{ background: '#24343e', border: 0, borderRadius: 8, color: '#fbf7ed', fontSize: 10 }} /></RePieChart></ResponsiveContainer></div><div className="donut-legend">{categoryData.slice(0, 3).map((item, index) => <div className="legend-line" key={item.name}><span className={`category-dot ${index === 1 ? 'coral' : index === 2 ? 'gold' : ''}`} /><span style={{ width: 77 }}>{item.name}</span><div className="bar-track"><div className="bar-fill" style={{ width: `${Math.max(10, item.value / (categoryData[0]?.value || 1) * 100)}%`, background: ['#2f8c79', '#e9785f', '#d4a843'][index] }} /></div></div>)}</div></div></section>
    </div>
    <section className="card" style={{ marginTop: 15 }}><div className="card-header"><div><h2>Latest movement</h2><p>The most recent entries in your ledger</p></div><Link href="/transactions" className="tag teal" data-testid="link-view-transactions">View all</Link></div><div className="card-body" style={{ paddingTop: 13 }}><TransactionTable transactions={latest} compact /></div></section>
    {transactions.length === 0 && <section className="card empty" style={{ marginTop: 15 }}><div className="empty-icon"><Wallet size={19} /></div><h2>Your command center is ready.</h2><p>Start with a manual entry or reload the considered demo dataset for tomorrow's presentation.</p><button className="btn btn-primary" onClick={() => { resetDemo(); showToast('Demo dataset restored'); }} data-testid="button-restore-demo"><RefreshCw size={14} /> Restore demo data</button></section>}
    {toast && <div className="toast"><Check size={15} />{toast}</div>}
  </main>;
}

function TransactionTable({ transactions, onEdit, onDelete, compact = false }: { transactions: Transaction[]; onEdit?: (transaction: Transaction) => void; onDelete?: (id: string) => void; compact?: boolean }) {
  return <div className="table-wrap"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Type</th><th style={{ textAlign: 'right' }}>Amount</th>{!compact && <th />}</tr></thead><tbody>{transactions.map((transaction) => <tr key={transaction.id} data-testid={`row-transaction-${transaction.id}`}><td className="mono" style={{ color: 'hsl(var(--muted-foreground))', fontSize: 10 }}>{shortDate(transaction.date)}</td><td><strong>{transaction.description}</strong></td><td><span className="tag">{transaction.category}</span></td><td><span className={`tag ${transaction.type === 'Income' ? 'teal' : 'coral'}`}>{transaction.type}</span></td><td className={`amount ${transaction.type.toLowerCase()}`} style={{ textAlign: 'right' }}>{transaction.type === 'Income' ? '+' : '-'}{money2(transaction.amount)}</td>{!compact && <td><div className="actions"><button className="action-icon" onClick={() => onEdit?.(transaction)} aria-label={`Edit ${transaction.description}`} data-testid={`button-edit-${transaction.id}`}><Pencil size={14} /></button><button className="action-icon delete" onClick={() => onDelete?.(transaction.id)} aria-label={`Delete ${transaction.description}`} data-testid={`button-delete-${transaction.id}`}><Trash2 size={14} /></button></div></td>}</tr>)}</tbody></table>{transactions.length === 0 && <div className="empty"><div className="empty-icon"><FolderOpen size={18} /></div><h3>No transactions match.</h3><p>Try widening your filters or add a new entry to the ledger.</p></div>}</div>;
}

type TransactionDraft = Omit<Transaction, 'id'>;
const blankTransaction: TransactionDraft = { date: dateInput(), description: '', amount: 0, type: 'Expense', category: 'Other' };

function TransactionModal({ initial, onClose, onSave }: { initial?: Transaction; onClose: () => void; onSave: (draft: TransactionDraft) => void }) {
  const [form, setForm] = useState<TransactionDraft>(initial ? { date: initial.date, description: initial.description, amount: initial.amount, type: initial.type, category: initial.category } : blankTransaction);
  const set = (key: keyof TransactionDraft, value: string | number) => setForm((current) => ({ ...current, [key]: value }));
  return <div className="modal-backdrop" role="dialog" aria-modal="true"><div className="modal"><div className="modal-head"><div><div className="eyebrow">{initial ? 'Edit ledger entry' : 'New ledger entry'}</div><h2>{initial ? 'Tune the details' : 'Add a transaction'}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close form" data-testid="button-close-transaction-form"><X size={16} /></button></div><div className="modal-body"><div className="form-grid"><div className="field"><label htmlFor="transaction-date">Date</label><input id="transaction-date" className="input" type="date" value={form.date} onChange={(e) => set('date', e.target.value)} data-testid="input-transaction-date" /></div><div className="field"><label htmlFor="transaction-type">Type</label><select id="transaction-type" className="select" value={form.type} onChange={(e) => set('type', e.target.value as TransactionType)} data-testid="select-transaction-type"><option>Expense</option><option>Income</option></select></div><div className="field full"><label htmlFor="transaction-description">Description</label><input id="transaction-description" className="input" placeholder="e.g. library book, stipend, metro pass" value={form.description} onChange={(e) => set('description', e.target.value)} data-testid="input-transaction-description" /></div><div className="field"><label htmlFor="transaction-amount">Amount</label><input id="transaction-amount" className="input" type="number" min="0" step="0.01" value={form.amount || ''} onChange={(e) => set('amount', Number(e.target.value))} data-testid="input-transaction-amount" /></div><div className="field"><label htmlFor="transaction-category">Category</label><select id="transaction-category" className="select" value={form.category} onChange={(e) => set('category', e.target.value as Category)} data-testid="select-transaction-category">{categories.map((category) => <option key={category}>{category}</option>)}</select></div></div><div className="modal-actions"><button className="btn btn-quiet" onClick={onClose} data-testid="button-cancel-transaction">Cancel</button><button className="btn btn-primary" disabled={!form.description.trim() || form.amount <= 0 || !form.date} onClick={() => onSave({ ...form, description: form.description.trim() })} data-testid="button-save-transaction"><Check size={14} /> {initial ? 'Save changes' : 'Add to ledger'}</button></div></div></div></div>;
}

type CsvRow = TransactionDraft & { valid: boolean; reason?: string };
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const source = text.replace(/^\uFEFF/, '');
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') { field += '"'; index += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field.length === 0) quoted = true;
    else if (char === ',') { row.push(field.trim()); field = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[index + 1] === '\n') index += 1;
      row.push(field.trim()); field = '';
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
    } else field += char;
  }
  if (quoted) throw new Error('A quoted field is not closed. Check the CSV file and try again.');
  row.push(field.trim());
  if (row.some((cell) => cell !== '')) rows.push(row);
  return rows;
}

function AddTransactions() {
  const { transactions, addTransaction, updateTransaction, deleteTransaction, categoryCorrections } = useFinance();
  const [modal, setModal] = useState<Transaction | 'new' | null>(null);
  const [toast, setToast] = useState('');
  const [csvRows, setCsvRows] = useState<CsvRow[]>([]);
  const [draggingFile, setDraggingFile] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const sorted = useMemo(() => [...transactions].sort((a, b) => b.date.localeCompare(a.date)), [transactions]);
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2700); };
  const handleFile = (file?: File) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') { notify('Choose a .csv file to import'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      let records: string[][];
      try { records = parseCsv(String(reader.result || '')); }
      catch (error) { notify(error instanceof Error ? error.message : 'Could not read this CSV'); return; }
      if (records.length < 2) { notify('CSV needs a header and at least one row'); return; }
      const headers = records[0].map((header) => header.trim().toLowerCase());
      const missing = ['date', 'description', 'amount'].filter((header) => !headers.includes(header));
      if (missing.length) { notify('Missing CSV column' + (missing.length > 1 ? 's' : '') + ': ' + missing.join(', ')); return; }
      const idx = (name: string) => headers.indexOf(name);
      const rows = records.slice(1).map((values): CsvRow => {
        const date = values[idx('date')] || '';
        const description = values[idx('description')] || '';
        const amount = Number(values[idx('amount')]);
        const rawType = values[idx('type')] || 'Expense';
        const type: TransactionType = rawType.toLowerCase() === 'income' ? 'Income' : 'Expense';
        const rawCategory = values[idx('category')] as Category;
        const inferred = inferCategory(description, categoryCorrections);
        const category = categories.includes(rawCategory) ? rawCategory : inferred.category;
        const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + 'T00:00:00Z') : null;
        const validDate = parsedDate && !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === date;
        const reason = !validDate ? 'Use a real date in YYYY-MM-DD format' : !description ? 'Description is required' : !Number.isFinite(amount) || amount <= 0 ? 'Amount must be a positive number' : undefined;
        return { date, description, amount, type, category, valid: !reason, reason };
      });
      setCsvRows(rows); notify(rows.length + ' rows parsed — review before importing');
    };
    reader.onerror = () => notify('Could not read that file. Please try another CSV.');
    reader.readAsText(file);
  };
  const importCsv = () => { csvRows.filter((row) => row.valid).forEach(({ valid: _valid, reason: _reason, ...row }) => addTransaction(row)); setCsvRows([]); notify('Valid rows added to your ledger'); };
  return <main className="page"><PageHead eyebrow="Ledger / manual or batch" title="Bring in the real picture." description="Capture the small daily decisions and the large one-offs. Fin$co makes both legible without sending your data anywhere." action={<button className="btn btn-primary" onClick={() => setModal('new')} data-testid="button-new-transaction"><Plus size={15} /> New transaction</button>} />
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1fr) 310px', gap: 15, marginBottom: 15 }}>
      <section className="card"><div className="card-header"><div><h2>Import a CSV</h2><p>Expected columns: date, description, amount, type, category</p></div><FileSpreadsheet size={19} color="hsl(var(--primary))" /></div><div className="card-body"><div className={`dropzone${draggingFile ? ' dropzone-active' : ''}`} onDragOver={(event) => { event.preventDefault(); setDraggingFile(true); }} onDragLeave={() => setDraggingFile(false)} onDrop={(event) => { event.preventDefault(); setDraggingFile(false); handleFile(event.dataTransfer.files?.[0]); }}><Upload size={22} /><strong>Drop your transaction file here</strong><p>We validate each row in your browser before import.</p><button type="button" className="btn btn-quiet btn-small" onClick={() => inputRef.current?.click()} data-testid="button-choose-csv"><FolderOpen size={13} /> Choose CSV</button><input id="csv-upload" className="visually-hidden-file" ref={inputRef} type="file" accept=".csv,text/csv" aria-label="Choose a CSV file" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; handleFile(file); }} data-testid="input-csv-upload" /></div></div></section>
      <section className="card card-pad"><div className="eyebrow">Quick read</div><div className="kpi-row" style={{ marginTop: 14 }}><div className="kpi-big">{transactions.length}</div><span className="tag teal">ledger rows</span></div><p className="subhead" style={{ fontSize: 11, marginTop: 10 }}>Your local workspace is persisted automatically. Nothing leaves this browser.</p><button className="btn btn-quiet btn-small" onClick={() => { inputRef.current?.click(); }} data-testid="button-browse-csv"><Upload size={13} /> Browse files</button></section>
    </div>
    {csvRows.length > 0 && <section className="card" style={{ marginBottom: 15 }}><div className="card-header"><div><h2>Import preview</h2><p>{csvRows.filter((r) => r.valid).length} valid of {csvRows.length} rows</p></div><div style={{ display: 'flex', gap: 8 }}><button className="btn btn-quiet btn-small" onClick={() => setCsvRows([])} data-testid="button-cancel-csv">Discard</button><button className="btn btn-primary btn-small" disabled={!csvRows.some((row) => row.valid)} onClick={importCsv} data-testid="button-import-csv"><Check size={13} /> Import valid rows</button></div></div><div className="card-body"><div className="table-wrap"><table><thead><tr><th>Status</th><th>Date</th><th>Description</th><th>Amount</th><th>Category</th><th>Validation</th></tr></thead><tbody>{csvRows.map((row, index) => <tr key={index}><td>{row.valid ? <span className="tag teal">Ready</span> : <span className="tag coral">Review</span>}</td><td className="mono">{row.date}</td><td>{row.description || '—'}</td><td className="amount">{money2(row.amount)}</td><td><span className="tag">{row.category}</span></td><td style={{ color: 'hsl(var(--muted-foreground))', fontSize: 10 }}>{row.reason || 'Category confidence: inferred'}</td></tr>)}</tbody></table></div></div></section>}
    <section className="card"><div className="card-header"><div><h2>Ledger</h2><p>{transactions.length} entries, newest first</p></div><span className="tag">{transactions.filter((t) => t.type === 'Expense').length} outflows</span></div><div className="card-body" style={{ paddingTop: 13 }}><TransactionTable transactions={sorted} onEdit={setModal} onDelete={(id) => { if (window.confirm('Delete this transaction?')) { deleteTransaction(id); notify('Transaction removed'); } }} /></div></section>
    {modal && <TransactionModal initial={modal === 'new' ? undefined : modal} onClose={() => setModal(null)} onSave={(draft) => { modal === 'new' ? addTransaction(draft) : updateTransaction(modal.id, draft); setModal(null); notify(modal === 'new' ? 'Transaction added' : 'Changes saved'); }} />}
    {toast && <div className="toast"><Check size={15} />{toast}</div>}
  </main>;
}

function ExpenseAnalyzer() {
  const { transactions } = useFinance();
  const expenses = transactions.filter((t) => t.type === 'Expense');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [range, setRange] = useState('All time');
  const filtered = useMemo(() => expenses.filter((transaction) => {
    const matchesQuery = transaction.description.toLowerCase().includes(query.toLowerCase()) || transaction.category.toLowerCase().includes(query.toLowerCase());
    const days = range === '30 days' ? 30 : range === '90 days' ? 90 : Infinity;
    const matchesRange = (Date.now() - new Date(`${transaction.date}T00:00:00`).getTime()) / 86400000 <= days;
    return matchesQuery && (category === 'All' || transaction.category === category) && matchesRange;
  }), [expenses, query, category, range]);
  const byCategory = useMemo(() => categories.map((name) => ({ name, amount: filtered.filter((t) => t.category === name).reduce((s, t) => s + t.amount, 0) })).filter((item) => item.amount > 0).sort((a, b) => b.amount - a.amount), [filtered]);
  const daily = useMemo(() => { const map = new Map<string, number>(); filtered.forEach((t) => map.set(t.date, (map.get(t.date) || 0) + t.amount)); return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, amount]) => ({ date: shortDate(date), amount })); }, [filtered]);
  const maxCategory = byCategory[0]?.amount || 1;
  return <main className="page"><PageHead eyebrow="Analyzer / patterns in the ledger" title="Make spending make sense." description="Slice the same live dataset by time, category, and search. Every visual below updates as your local ledger changes." action={<button className="btn btn-quiet" onClick={() => { setQuery(''); setCategory('All'); setRange('All time'); }} data-testid="button-reset-filters"><RefreshCw size={14} /> Reset filters</button>} />
    <section className="card card-pad" style={{ marginBottom: 15 }}><div className="filters"><div className="search-wrap"><Search size={14} /><input className="input" placeholder="Search descriptions or categories" value={query} onChange={(e) => setQuery(e.target.value)} data-testid="input-search-expenses" /></div><select className="select" value={category} onChange={(e) => setCategory(e.target.value)} data-testid="select-filter-category"><option>All</option>{categories.map((item) => <option key={item}>{item}</option>)}</select><select className="select" value={range} onChange={(e) => setRange(e.target.value)} data-testid="select-filter-range"><option>All time</option><option>30 days</option><option>90 days</option></select><span className="tag">{filtered.length} matching</span></div></section>
    <div className="stats-grid"><MetricCard label="Filtered spend" value={money(filtered.reduce((s, t) => s + t.amount, 0))} foot={`${range.toLowerCase()} · ${category}`} /><MetricCard label="Average expense" value={money(filtered.length ? filtered.reduce((s, t) => s + t.amount, 0) / filtered.length : 0)} foot="Per matching transaction" /><MetricCard label="Largest category" value={byCategory[0]?.name || '—'} foot={byCategory[0] ? money(byCategory[0].amount) : 'No matches'} tone="positive" /><MetricCard label="Largest single outflow" value={money(Math.max(0, ...filtered.map((t) => t.amount)))} foot={filtered.length ? 'Review this item in the ledger' : 'No matches'} tone="warn" /></div>
    <div className="dashboard-grid"><section className="card wide"><div className="card-header"><div><h2>Spending pulse</h2><p>Daily outflow in the current filter</p></div><Activity size={17} color="hsl(var(--primary))" /></div><div className="card-body"><div className="chart-wrap tall"><ResponsiveContainer width="100%" height="100%"><BarChart data={daily} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}><CartesianGrid vertical={false} stroke="#e7e1d6" /><XAxis dataKey="date" axisLine={false} tickLine={false} /><YAxis axisLine={false} tickLine={false} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} /><Tooltip contentStyle={{ background: '#24343e', border: 0, borderRadius: 8, color: '#fbf7ed', fontSize: 11 }} formatter={(value: number) => [money(value), 'Spend']} /><Bar dataKey="amount" fill="#2f8c79" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div></div></section><section className="card"><div className="card-header"><div><h2>Category weight</h2><p>Relative share of selected spend</p></div><PieChart size={17} color="hsl(var(--primary))" /></div><div className="card-body"><div className="list">{byCategory.slice(0, 7).map((item, index) => <div key={item.name}><div className="list-row" style={{ marginBottom: 6 }}><div className="row-meta"><span className={`category-dot ${index === 1 ? 'coral' : index === 2 ? 'gold' : ''}`} /><span className="row-name">{item.name}</span></div><span className="row-value">{money(item.amount)}</span></div><div className="bar-track"><div className="bar-fill" style={{ width: `${item.amount / maxCategory * 100}%`, background: index === 1 ? 'hsl(var(--accent))' : index === 2 ? 'hsl(39 73% 54%)' : undefined }} /></div></div>)}{byCategory.length === 0 && <p className="subhead">No category data in this filter.</p>}</div></div></section></div>
    <section className="card" style={{ marginTop: 15 }}><div className="card-header"><div><h2>Searchable expense detail</h2><p>Showing {filtered.length} of {expenses.length} expense rows</p></div><Filter size={17} color="hsl(var(--muted-foreground))" /></div><div className="card-body" style={{ paddingTop: 13 }}><TransactionTable transactions={filtered} compact /></div></section>
  </main>;
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function AIAnalysis() {
  const { transactions, categoryCorrections, saveCategoryCorrection } = useFinance();
  const expenses = transactions.filter((transaction) => transaction.type === 'Expense');
  const [sampleDescription, setSampleDescription] = useState('Swiggy dinner');
  const [correctionCategory, setCorrectionCategory] = useState<Category>('Food');
  const anomalyDetails = expenses.flatMap((transaction) => {
    const peers = expenses.filter((peer) => peer.id !== transaction.id && peer.category === transaction.category).map((peer) => peer.amount);
    if (peers.length < 4) return [];
    const baseline = median(peers);
    const reviewLine = baseline * 2.5;
    return transaction.amount > reviewLine ? [{ transaction, baseline, reviewLine, peerCount: peers.length, multiple: transaction.amount / baseline, aboveTypical: transaction.amount - baseline }] : [];
  }).sort((a, b) => b.transaction.amount - a.transaction.amount);
  const prediction = inferCategory(sampleDescription, categoryCorrections);
  const correctionKey = normalizeDescription(sampleDescription);
  const alreadyCorrected = Boolean(correctionKey && categoryCorrections[correctionKey] === correctionCategory);
  useEffect(() => { setCorrectionCategory(prediction.category); }, [sampleDescription, prediction.category]);
  const classification = useMemo(() => categories.map((category) => {
    const entries = expenses.filter((transaction) => transaction.category === category);
    return { category, count: entries.length, total: entries.reduce((sum, transaction) => sum + transaction.amount, 0), typical: entries.length ? median(entries.map((transaction) => transaction.amount)) : 0 };
  }).filter((item) => item.count).sort((a, b) => b.total - a.total), [expenses]);
  const totalExpenses = expenses.reduce((sum, transaction) => sum + transaction.amount, 0);
  return <main className="page"><PageHead eyebrow="Intelligence / local inference" title="Let the pattern surface." description={`A TF-IDF + Logistic Regression model trained on ${categoryModel.trainingExamples} fictional examples suggests transaction categories in your browser. Its estimates are not guarantees; your descriptions stay on this device.`} action={<span className="tag teal"><ShieldCheck size={12} /> Browser-only analysis</span>} />
    <div className="ai-grid">
      <section className="card feature-card"><div className="feature-icon"><BrainCircuit size={18} /></div><h2>Trained category model</h2><p>TF-IDF + Logistic Regression trained on 264 synthetic examples across 11 categories. A 66-row synthetic holdout scored 84.8%; real transaction descriptions may differ.</p><div className="confidence"><div className="bar-track"><div className="bar-fill" style={{ width: `${prediction.confidence}%` }} /></div><span>{prediction.corrected ? 'Using your saved correction' : `${prediction.confidence}% model estimate for the example below`}</span></div></section>
      <section className="card feature-card"><div className="feature-icon" style={{ color: 'hsl(var(--accent))', background: 'hsl(var(--accent) / .1)' }}><AlertTriangle size={18} /></div><h2>Spending review</h2><p>{anomalyDetails.length ? `${anomalyDetails.length} transaction${anomalyDetails.length > 1 ? 's' : ''} crossed the category review line. Each is compared with the median of at least 4 other expenses in its category.` : 'No expenses crossed the review line. FinSco needs at least 5 entries in a category before it can compare an expense with 4 peers.'}</p><div className="confidence"><div className="bar-track"><div className="bar-fill" style={{ width: anomalyDetails.length ? '88%' : '42%', background: 'hsl(var(--accent))' }} /></div><span>{anomalyDetails.length ? 'Review suggested' : 'No flags'}</span></div></section>
    </div>
    <div className="dashboard-grid" style={{ marginTop: 15 }}>
      <section className="card wide"><div className="card-header"><div><h2>Spending review</h2><p>Compares each expense to its same-category median; review line is 2.5× that median</p></div><span className="tag coral">{anomalyDetails.length} flagged</span></div>
        <div className="card-body" style={{ paddingTop: 13 }}>
          {anomalyDetails.length ? anomalyDetails.map(({ transaction, baseline, reviewLine, peerCount, multiple, aboveTypical }) => <article key={transaction.id} style={{ border: '1px solid hsl(var(--border))', borderRadius: 10, padding: 14, marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}><div><span className="tag coral">{transaction.category} · review</span><h3 style={{ margin: '9px 0 3px' }}>{transaction.description}</h3><span className="row-caption">{shortDate(transaction.date)} · compared with {peerCount} other {transaction.category.toLowerCase()} expenses</span></div><strong className="amount expense">{money(transaction.amount)}</strong></div>
            <p style={{ margin: '12px 0 6px' }}>This is <strong>{multiple.toFixed(1)}×</strong> the category median of <strong>{money(baseline)}</strong>, or <strong>{money(aboveTypical)}</strong> above the typical amount. It crossed the review line of {money(reviewLine)}.</p>
            <p className="row-caption" style={{ margin: 0 }}><strong>Worth checking:</strong> Was it a planned one-off, a duplicate charge, a shared or split bill, or a transaction that belongs in another category? An unusual amount is a prompt to review, not proof that something is wrong.</p>
          </article>) : <div className="empty"><div className="empty-icon"><AlertTriangle size={18} /></div><h3>No spending flags yet.</h3><p>There are {expenses.length} expenses across {new Set(expenses.map((transaction) => transaction.category)).size} categories. A category needs 5 entries before FinSco can compare one with 4 other entries in that category.</p></div>}
        </div>
      </section>
      <section className="card"><div className="card-header"><div><h2>Category spend analysis</h2><p>{money(totalExpenses)} across {expenses.length} expenses</p></div><Zap size={17} color="hsl(var(--primary))" /></div><div className="card-body"><div className="list">{classification.slice(0, 7).map((item, index) => <div className="list-row" key={item.category}><div className="row-meta"><span className={`category-dot ${index === 1 ? 'coral' : index === 2 ? 'gold' : ''}`} /><span className="row-name">{item.category}<span className="row-caption" style={{ display: 'block' }}>{item.count} expenses · median {money(item.typical)}</span></span></div><span className="tag">{money(item.total)}</span></div>)}</div>{!classification.length && <p className="subhead">Import or add expenses to build a category comparison.</p>}</div></section>
    </div>
    <section className="card card-pad classification-card" style={{ marginTop: 15 }}><div><div className="eyebrow">Try the classifier</div><h2 style={{ marginTop: 8 }}>What category fits this transaction?</h2><p className="subhead">The model scores description words and pairs, then estimates a category. The displayed percentage is a model estimate, not a calibrated promise. If you correct a result, FinSco saves that exact description and category privately in this browser for this signed-in account.</p></div>
      <div className="classification-form"><input className="input" value={sampleDescription} onChange={(event) => setSampleDescription(event.target.value)} aria-label="Transaction description to classify" data-testid="input-classification-description" /><div className="classification-result"><span className="tag teal">Suggested category</span><strong>{prediction.category}</strong><span className="mono">{prediction.corrected ? 'Your saved correction' : `${prediction.confidence}% model estimate`}</span></div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 10 }}><label htmlFor="category-correction">Your correction</label><select id="category-correction" className="select" value={correctionCategory} onChange={(event) => setCorrectionCategory(event.target.value as Category)} data-testid="select-category-correction">{categories.map((category) => <option key={category}>{category}</option>)}</select><button className="btn btn-quiet btn-small" disabled={!sampleDescription.trim() || alreadyCorrected} onClick={() => saveCategoryCorrection(sampleDescription, correctionCategory)} data-testid="button-save-category-correction">{alreadyCorrected ? 'Saved for this description' : 'Save correction'}</button></div>
      </div>
      <div className="model-steps"><div><span className="tag teal">01 · TF-IDF</span><p>Turn description words and word pairs into weighted features.</p></div><div><span className="tag teal">02 · Logistic Regression</span><p>Estimate the best matching category from the synthetic training examples.</p></div><div><span className="tag coral">03 · Your correction</span><p>Corrected category suggestions are saved locally and reused for the same normalized description.</p></div></div>
    </section>
  </main>;
}
type HoldingDraft = Omit<Holding, 'id'>;
function Portfolio() {
  const { holdings, addHolding, updateHolding, deleteHolding } = useFinance();
  const [editing, setEditing] = useState<Holding | 'new' | null>(null);
  const [draft, setDraft] = useState<HoldingDraft>({ symbol: '', name: '', shares: 1, purchasePrice: 0, currentPrice: 0 });
  const totalInvested = holdings.reduce((s, h) => s + h.shares * h.purchasePrice, 0);
  const currentValue = holdings.reduce((s, h) => s + h.shares * h.currentPrice, 0);
  const pnl = currentValue - totalInvested;
  const open = (holding?: Holding) => { setEditing(holding || 'new'); setDraft(holding ? { symbol: holding.symbol, name: holding.name, shares: holding.shares, purchasePrice: holding.purchasePrice, currentPrice: holding.currentPrice } : { symbol: '', name: '', shares: 1, purchasePrice: 0, currentPrice: 0 }); };
  const set = (key: keyof HoldingDraft, value: string | number) => setDraft((current) => ({ ...current, [key]: value }));
  return <main className="page"><PageHead eyebrow="Portfolio / manual market snapshot" title="See your ownership clearly." description="Keep a simple, honest record of what you hold. Prices are intentionally manual in this demo, so the calculations stay transparent and offline." action={<button className="btn btn-primary" onClick={() => open()} data-testid="button-new-holding"><Plus size={15} /> Add holding</button>} />
    <div className="stats-grid"><MetricCard label="Current value" value={money(currentValue)} foot={`${holdings.length} holdings tracked`} tone="positive" /><MetricCard label="Cost basis" value={money(totalInvested)} foot="Total purchase value" /><MetricCard label="Unrealized P&L" value={`${pnl >= 0 ? '+' : '-'}${money(pnl)}`} foot={totalInvested ? `${pnl / totalInvested * 100 >= 0 ? '+' : ''}${(pnl / totalInvested * 100).toFixed(1)}% since purchase` : 'Add a holding'} tone={pnl >= 0 ? 'positive' : 'warn'} /><MetricCard label="Largest position" value={holdings[0]?.symbol || '—'} foot={holdings[0] ? money(holdings[0].shares * holdings[0].currentPrice) : 'No holdings'} /></div>
    <div className="allocation-layout"><section className="card"><div className="card-header"><div><h2>Allocation</h2><p>Current value by holding</p></div><PieChart size={17} color="hsl(var(--primary))" /></div><div className="card-body"><div style={{ height: 190 }}><ResponsiveContainer width="100%" height="100%"><RePieChart><Pie data={holdings.map((h) => ({ name: h.symbol, value: h.shares * h.currentPrice }))} dataKey="value" innerRadius={52} outerRadius={75} paddingAngle={3} stroke="none">{holdings.map((h, i) => <Cell key={h.id} fill={['#2f8c79', '#e9785f', '#d4a843', '#718b9a'][i % 4]} />)}</Pie><Tooltip formatter={(value: number) => money(value)} contentStyle={{ background: '#24343e', border: 0, borderRadius: 8, color: '#fbf7ed', fontSize: 10 }} /></RePieChart></ResponsiveContainer></div><div className="list">{holdings.map((h, i) => <div className="list-row" key={h.id}><div className="row-meta"><span className="category-dot" style={{ background: ['#2f8c79', '#e9785f', '#d4a843', '#718b9a'][i % 4] }} /><span className="row-name">{h.symbol}</span></div><span className="row-value">{money(h.shares * h.currentPrice)}</span></div>)}</div>{holdings.length === 0 && <div className="empty"><div className="empty-icon"><BriefcaseBusiness size={18} /></div><p>Add your first holding to see allocation.</p></div>}</div></section><section className="card"><div className="card-header"><div><h2>Holdings</h2><p>Manual entry · no live market feed</p></div><span className="tag teal"><Landmark size={11} /> Offline</span></div><div className="card-body" style={{ paddingTop: 13 }}><div className="table-wrap"><table><thead><tr><th>Asset</th><th>Shares</th><th>Value</th><th>P&amp;L</th><th /></tr></thead><tbody>{holdings.map((h) => { const value = h.shares * h.currentPrice; const gain = value - h.shares * h.purchasePrice; return <tr key={h.id} data-testid={`row-holding-${h.id}`}><td><strong>{h.symbol}</strong><div className="row-caption">{h.name}</div></td><td className="mono">{h.shares}</td><td className="holding-value">{money(value)}</td><td className={gain >= 0 ? 'pnl-positive amount' : 'pnl-negative amount'}>{gain >= 0 ? '+' : '-'}{money(gain)}</td><td><div className="actions"><button className="action-icon" onClick={() => open(h)} aria-label={`Edit ${h.symbol}`} data-testid={`button-edit-holding-${h.id}`}><Pencil size={14} /></button><button className="action-icon delete" onClick={() => { if (window.confirm(`Delete ${h.symbol} holding?`)) deleteHolding(h.id); }} aria-label={`Delete ${h.symbol}`} data-testid={`button-delete-holding-${h.id}`}><Trash2 size={14} /></button></div></td></tr>; })}</tbody></table></div></div></section></div>
    {editing && <div className="modal-backdrop" role="dialog"><div className="modal"><div className="modal-head"><div><div className="eyebrow">Portfolio position</div><h2>{editing === 'new' ? 'Add a holding' : 'Edit a holding'}</h2></div><button className="icon-button" onClick={() => setEditing(null)} aria-label="Close holding form" data-testid="button-close-holding-form"><X size={16} /></button></div><div className="modal-body"><div className="form-grid"><div className="field"><label>Symbol</label><input className="input" placeholder="INFY" value={draft.symbol} onChange={(e) => set('symbol', e.target.value.toUpperCase())} data-testid="input-holding-symbol" /></div><div className="field"><label>Company name</label><input className="input" placeholder="Infosys Ltd." value={draft.name} onChange={(e) => set('name', e.target.value)} data-testid="input-holding-name" /></div><div className="field"><label>Shares</label><input className="input" type="number" min="0.01" step="0.01" value={draft.shares || ''} onChange={(e) => set('shares', Number(e.target.value))} data-testid="input-holding-shares" /></div><div className="field"><label>Purchase price</label><input className="input" type="number" min="0" step="0.01" value={draft.purchasePrice || ''} onChange={(e) => set('purchasePrice', Number(e.target.value))} data-testid="input-holding-purchase-price" /></div><div className="field full"><label>Current price snapshot</label><input className="input" type="number" min="0" step="0.01" value={draft.currentPrice || ''} onChange={(e) => set('currentPrice', Number(e.target.value))} data-testid="input-holding-current-price" /></div></div><div className="modal-actions"><button className="btn btn-quiet" onClick={() => setEditing(null)} data-testid="button-cancel-holding">Cancel</button><button className="btn btn-primary" disabled={!draft.symbol || !draft.name || draft.shares <= 0 || draft.currentPrice <= 0} onClick={() => { editing === 'new' ? addHolding(draft) : updateHolding(editing.id, draft); setEditing(null); }} data-testid="button-save-holding"><Check size={14} /> Save position</button></div></div></div></div>}
  </main>;
}

function Insights() {
  const { transactions, holdings } = useFinance();
  const expenses = transactions.filter((t) => t.type === 'Expense');
  const income = transactions.filter((t) => t.type === 'Income').reduce((s, t) => s + t.amount, 0);
  const spend = expenses.reduce((s, t) => s + t.amount, 0);
  const byCategory = categories.map((category) => ({ category, value: expenses.filter((t) => t.category === category).reduce((s, t) => s + t.amount, 0) })).filter((x) => x.value).sort((a, b) => b.value - a.value);
  const recurringRent = expenses.filter((t) => t.category === 'Rent').reduce((s, t) => s + t.amount, 0);
  const unusual = expenses.filter((t) => t.amount > (expenses.length ? spend / expenses.length * 2.5 : Infinity)).sort((a, b) => b.amount - a.amount)[0];
  const savingsRate = income ? (income - spend) / income * 100 : 0;
  const narratives = [
    { icon: TrendingUp, tone: 'teal', eyebrow: 'Buffer', title: savingsRate > 25 ? 'Your buffer is doing real work.' : 'Your buffer has room to grow.', copy: income ? `Across ${transactions.length} entries, you retained ${savingsRate.toFixed(1)}% of tracked income. ${savingsRate > 25 ? 'That is a strong base for a student building optionality.' : 'A small category cap could make the next cycle feel lighter.'}` : 'Add income and expense entries to unlock a savings-rate narrative.' },
    { icon: CalendarDays, tone: 'gold', eyebrow: 'Recurring', title: 'The predictable bits are visible.', copy: recurringRent ? `${money(recurringRent)} is tagged as rent across the current dataset. That recurring commitment is your clearest planning anchor.` : 'No recurring rent pattern is visible yet. Tag regular costs consistently to reveal your baseline.' },
    { icon: AlertTriangle, tone: 'coral', eyebrow: 'Watchlist', title: unusual ? `${unusual.description} deserves context.` : 'No outlier needs your attention.', copy: unusual ? `At ${money(unusual.amount)}, this is larger than your typical outflow. Add a note in its description or keep it as a deliberate one-off.` : 'Fin$co has not found a purchase far outside your normal expense range.' },
  ];
  return <main className="page"><PageHead eyebrow="Insights / narrative layer" title="A calmer view of your money." description="Not another dashboard. These are the few observations worth carrying into your next week, derived from the entries you have chosen to track." action={<Link href="/reports" className="btn btn-quiet" data-testid="link-open-reports"><FileBarChart2 size={14} /> Build a report</Link>} />
    <section className="card" style={{ marginBottom: 15 }}><div className="card-body"><div className="eyebrow">The current read</div><h2 style={{ fontSize: 25, marginTop: 9, maxWidth: 720 }}>{savingsRate >= 0 ? 'You have more control than the raw numbers suggest.' : 'The signal is asking for a reset, not a reaction.'}</h2><p className="subhead">{savingsRate >= 0 ? `A ${savingsRate.toFixed(1)}% retained-income rate and ${holdings.length} manual portfolio positions show a student building a financial system, not just recording transactions.` : 'Your tracked outflow is ahead of tracked income. Use the analyzer to locate the pressure point, then decide what deserves to change.'}</p></div></section>
    <div className="ai-grid">{narratives.map(({ icon: Icon, tone, eyebrow, title, copy }) => <section className="card feature-card" key={eyebrow}><div className="feature-icon" style={{ color: tone === 'coral' ? 'hsl(var(--accent))' : tone === 'gold' ? 'hsl(39 73% 45%)' : undefined, background: tone === 'coral' ? 'hsl(var(--accent) / .1)' : tone === 'gold' ? 'hsl(39 73% 54% / .12)' : undefined }}><Icon size={18} /></div><div className="eyebrow">{eyebrow}</div><h2 style={{ marginTop: 6 }}>{title}</h2><p>{copy}</p></section>)}</div>
    <section className="card" style={{ marginTop: 15 }}><div className="card-header"><div><h2>Category signal</h2><p>What proportion of expense is being claimed by each category</p></div><span className="tag">{money(spend)} total spend</span></div><div className="card-body">{byCategory.slice(0, 6).map((item) => <div key={item.category} style={{ marginBottom: 16 }}><div className="list-row" style={{ marginBottom: 7 }}><span className="row-name">{item.category}</span><span className="row-value">{money(item.value)} · {spend ? (item.value / spend * 100).toFixed(1) : '0.0'}%</span></div><div className="bar-track"><div className="bar-fill" style={{ width: `${spend ? item.value / spend * 100 : 0}%` }} /></div></div>)}</div></section>
  </main>;
}

function reportDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function Reports() {
  const { transactions, holdings } = useFinance();
  const { user } = useUser();
  const [period, setPeriod] = useState<'30d' | '90d' | '6m' | 'all'>('6m');
  const [toast, setToast] = useState('');
  const today = new Date();
  const todayKey = reportDateKey(today);
  const periodStart = new Date(today);
  if (period === '30d') periodStart.setDate(periodStart.getDate() - 29);
  if (period === '90d') periodStart.setDate(periodStart.getDate() - 89);
  if (period === '6m') periodStart.setMonth(periodStart.getMonth() - 6);
  const startKey = period === 'all' ? '' : reportDateKey(periodStart);
  const reportTransactions = transactions.filter((transaction) => transaction.date <= todayKey && (!startKey || transaction.date >= startKey));
  const reportExpenses = reportTransactions.filter((transaction) => transaction.type === 'Expense');
  const reportIncome = reportTransactions.filter((transaction) => transaction.type === 'Income');
  const income = reportIncome.reduce((sum, transaction) => sum + transaction.amount, 0);
  const expense = reportExpenses.reduce((sum, transaction) => sum + transaction.amount, 0);
  const net = income - expense;
  const savingsRate = income ? net / income * 100 : null;
  const portfolioValue = holdings.reduce((sum, holding) => sum + holding.shares * holding.currentPrice, 0);
  const portfolioCost = holdings.reduce((sum, holding) => sum + holding.shares * holding.purchasePrice, 0);
  const portfolioChange = portfolioValue - portfolioCost;
  const categoryRows = categories.map((category) => {
    const entries = reportExpenses.filter((transaction) => transaction.category === category);
    return { category, count: entries.length, total: entries.reduce((sum, transaction) => sum + transaction.amount, 0), medianAmount: entries.length ? median(entries.map((transaction) => transaction.amount)) : 0 };
  }).filter((item) => item.count).sort((a, b) => b.total - a.total);
  const monthMap = new Map<string, { income: number; expense: number; count: number }>();
  for (const transaction of reportTransactions) {
    const month = transaction.date.slice(0, 7);
    const current = monthMap.get(month) || { income: 0, expense: 0, count: 0 };
    if (transaction.type === 'Income') current.income += transaction.amount; else current.expense += transaction.amount;
    current.count += 1;
    monthMap.set(month, current);
  }
  const monthlyRows = [...monthMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, values]) => ({
    month: new Date(`${key}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    ...values, net: values.income - values.expense,
  }));
  const anomalyDetails = reportExpenses.flatMap((transaction) => {
    const peers = reportExpenses.filter((peer) => peer.id !== transaction.id && peer.category === transaction.category).map((peer) => peer.amount);
    if (peers.length < 4) return [];
    const baseline = median(peers);
    const reviewLine = baseline * 2.5;
    return transaction.amount > reviewLine ? [{ transaction, baseline, reviewLine, peerCount: peers.length, multiple: transaction.amount / baseline, aboveTypical: transaction.amount - baseline }] : [];
  }).sort((a, b) => b.transaction.amount - a.transaction.amount);
  const topCategory = categoryRows[0];
  const largestExpense = [...reportExpenses].sort((left, right) => right.amount - left.amount)[0];
  const repeatedMap = new Map<string, { description: string; category: Category; count: number; total: number }>();
  for (const transaction of reportExpenses) {
    const key = `${transaction.category}:${normalizeDescription(transaction.description)}`;
    const current = repeatedMap.get(key) || { description: transaction.description, category: transaction.category, count: 0, total: 0 };
    current.count += 1;
    current.total += transaction.amount;
    repeatedMap.set(key, current);
  }
  const repeatedDescriptions = [...repeatedMap.values()].filter((item) => item.count > 1).sort((left, right) => right.total - left.total);
  const earliestDate = reportTransactions.map((transaction) => transaction.date).sort()[0];
  const latestDate = reportTransactions.map((transaction) => transaction.date).sort().at(-1);
  const rangeLabel = period === '30d' ? 'Last 30 days' : period === '90d' ? 'Last 90 days' : period === '6m' ? 'Last 6 months' : 'All activity';
  const actualRange = earliestDate && latestDate ? `${new Date(`${earliestDate}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} – ${new Date(`${latestDate}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` : 'No transactions in this period';
  const reportOwner = user?.fullName || user?.username || 'Personal workspace';
  const reportDate = today.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2600); };
  const download = (content: string, filename: string, type: string) => { const blob = new Blob([content], { type }); const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click(); URL.revokeObjectURL(url); };
  const escapeCsv = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
  const downloadCsv = () => {
    const rows = [['date', 'description', 'amount', 'type', 'category'], ...reportTransactions.map((transaction) => [transaction.date, transaction.description, transaction.amount, transaction.type, transaction.category])];
    download(rows.map((row) => row.map(escapeCsv).join(',')).join('\n'), `finsco-transactions-${period}.csv`, 'text/csv');
    notify(`Downloaded ${reportTransactions.length} rows for ${rangeLabel.toLowerCase()}`);
  };
  const print = () => window.print();
  const signedText = (value: number) => `${value < 0 ? '−' : '+'}${money(value)}`;
  const narrative = !reportTransactions.length ? 'No transactions fall within this reporting period. Choose a wider period or add transactions to build the report.' : income ? `During ${rangeLabel.toLowerCase()}, you recorded ${money(income)} in income and ${money(expense)} in expenses, leaving a net ${net >= 0 ? 'surplus' : 'shortfall'} of ${money(Math.abs(net))}${savingsRate !== null ? ` (${savingsRate.toFixed(1)}% of tracked income)` : ''}.` : `During ${rangeLabel.toLowerCase()}, you recorded ${money(expense)} in expenses. No income was recorded in this period, so a savings rate cannot be calculated.`;
  return <main className="page report-page" data-testid="page-reports">
    <PageHead eyebrow="Reports / your financial activity" title="A report worth reading." description="Choose a period, see the patterns in your ledger, and print a clear report you can share or present." />
    <section className="report-controls" aria-label="Report controls"><label htmlFor="report-period">Reporting period</label><select id="report-period" className="select" value={period} onChange={(event) => setPeriod(event.target.value as typeof period)} data-testid="select-report-period"><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="6m">Last 6 months</option><option value="all">All activity</option></select><span className="report-control-spacer" /><button className="btn btn-quiet" onClick={downloadCsv} data-testid="button-download-csv"><FileSpreadsheet size={14} /> Download period CSV</button><button className="btn btn-primary" onClick={print} data-testid="button-print-report"><Download size={14} /> Print / save as PDF</button></section>
    <article className="report-document" data-testid="report-document">
      <header className="report-document-head"><div className="report-brand">FIN$CO <span>PERSONAL FINANCE</span></div><div className="report-kicker">PRIVATE FINANCIAL ACTIVITY REPORT</div><h2>Money, made legible.</h2><div className="report-meta"><span><strong>Prepared for</strong>{reportOwner}</span><span><strong>Reporting period</strong>{rangeLabel}</span><span><strong>Activity dates</strong>{actualRange}</span><span><strong>Generated</strong>{reportDate}</span></div></header>
      <div className="report-content">
        <section className="report-section-block"><div className="report-section-heading"><div><div className="eyebrow">01 / Overview</div><h3>Executive summary</h3></div><span className="report-muted">{reportTransactions.length} transactions</span></div><p className="report-narrative">{narrative}</p>
          <div className="report-kpis"><div className="report-kpi"><span>Income</span><strong>{money(income)}</strong><small>{reportIncome.length} entries</small></div><div className="report-kpi"><span>Expenses</span><strong>{money(expense)}</strong><small>{reportExpenses.length} entries</small></div><div className="report-kpi"><span>Net cash flow</span><strong className={net < 0 ? 'report-negative' : 'report-positive'}>{signedText(net)}</strong><small>Income less expenses</small></div><div className="report-kpi"><span>Savings rate</span><strong>{savingsRate === null ? '—' : `${savingsRate.toFixed(1)}%`}</strong><small>{savingsRate === null ? 'No income recorded' : 'Net as a share of income'}</small></div></div>
          <div className="report-observation-grid"><div><span>Largest single expense</span>{largestExpense ? <><strong>{largestExpense.description}</strong><p>{money(largestExpense.amount)} · {largestExpense.category} · {new Date(`${largestExpense.date}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</p></> : <p>No expenses recorded.</p>}</div><div><span>Repeated descriptions</span>{repeatedDescriptions.length ? <>{repeatedDescriptions.slice(0, 3).map((item) => <p key={`${item.category}-${item.description}`}><strong>{item.description}</strong> · {item.count} entries · {money(item.total)} total</p>)}<small>Repeated descriptions do not necessarily mean a scheduled payment.</small></> : <p>No exact descriptions repeat in this period.</p>}</div></div>
        </section>
        <section className="report-section-block"><div className="report-section-heading"><div><div className="eyebrow">02 / Cash flow</div><h3>Month-by-month movement</h3></div></div>{monthlyRows.length ? <div className="report-table-wrap"><table className="report-table"><thead><tr><th>Month</th><th>Income</th><th>Expenses</th><th>Net</th><th>Entries</th></tr></thead><tbody>{monthlyRows.map((row) => <tr key={row.month}><td><strong>{row.month}</strong></td><td>{money(row.income)}</td><td>{money(row.expense)}</td><td className={row.net < 0 ? 'report-negative' : 'report-positive'}>{signedText(row.net)}</td><td>{row.count}</td></tr>)}</tbody></table></div> : <p className="report-empty">No monthly cash flow to show for this period.</p>}</section>
        <section className="report-section-block"><div className="report-section-heading"><div><div className="eyebrow">03 / Spending</div><h3>Where expenses went</h3></div><span className="report-muted">{categoryRows.length} categories</span></div>{categoryRows.length ? <div className="report-table-wrap"><table className="report-table"><thead><tr><th>Category</th><th>Entries</th><th>Median entry</th><th>Share of spend</th><th>Total</th></tr></thead><tbody>{categoryRows.map((row) => <tr key={row.category}><td><strong>{row.category}</strong></td><td>{row.count}</td><td>{money(row.medianAmount)}</td><td>{expense ? `${(row.total / expense * 100).toFixed(1)}%` : '—'}</td><td>{money(row.total)}</td></tr>)}</tbody></table></div> : <p className="report-empty">No expenses are recorded for this period.</p>}{topCategory && <p className="report-callout"><strong>Largest category:</strong> {topCategory.category} accounts for {money(topCategory.total)} ({expense ? (topCategory.total / expense * 100).toFixed(1) : '0.0'}% of tracked expenses). The median entry is {money(topCategory.medianAmount)}.</p>}</section>
        <section className="report-section-block"><div className="report-section-heading"><div><div className="eyebrow">04 / Items to review</div><h3>Unusual expenses</h3></div><span className="report-muted">{anomalyDetails.length} flagged</span></div><p className="report-section-intro">FinSco compares an expense with other expenses in the same category. It flags amounts over 2.5× the category median when at least four comparison entries are available. Flags are prompts to review, not proof of a problem.</p>{anomalyDetails.length ? <div className="report-anomaly-list">{anomalyDetails.map(({ transaction, baseline, reviewLine, peerCount, multiple, aboveTypical }) => <div className="report-anomaly" key={transaction.id}><div className="report-anomaly-head"><div><span className="tag coral">{transaction.category}</span><h4>{transaction.description}</h4><span className="report-muted">{new Date(`${transaction.date}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} · {peerCount} comparison entries</span></div><strong>{money(transaction.amount)}</strong></div><p>This is {multiple.toFixed(1)}× the same-category median of {money(baseline)}—{money(aboveTypical)} above the typical entry—and crossed the review line of {money(reviewLine)}.</p><p className="report-muted"><strong>Consider:</strong> Was it a planned one-off, a duplicate, a shared bill, or a category that needs correction?</p></div>)}</div> : <p className="report-empty">No expenses crossed the review line. {reportExpenses.length ? 'Some categories may not yet have the five entries needed for a comparison.' : 'Add expenses to build a comparison.'}</p>}</section>
        <section className="report-section-block"><div className="report-section-heading"><div><div className="eyebrow">05 / Portfolio snapshot</div><h3>Manually entered holdings</h3></div><span className="report-muted">Prices are manual</span></div>{holdings.length ? <><div className="report-kpis report-kpis-three"><div className="report-kpi"><span>Current value</span><strong>{money(portfolioValue)}</strong><small>Current manual prices</small></div><div className="report-kpi"><span>Cost basis</span><strong>{money(portfolioCost)}</strong><small>Purchase prices × shares</small></div><div className="report-kpi"><span>Unrealized change</span><strong className={portfolioChange < 0 ? 'report-negative' : 'report-positive'}>{signedText(portfolioChange)}</strong><small>Not a realized return</small></div></div><div className="report-table-wrap"><table className="report-table"><thead><tr><th>Holding</th><th>Shares</th><th>Purchase price</th><th>Current price</th><th>Current value</th><th>Change</th></tr></thead><tbody>{holdings.map((holding) => { const value = holding.shares * holding.currentPrice; const change = value - holding.shares * holding.purchasePrice; return <tr key={holding.id}><td><strong>{holding.symbol}</strong><div className="report-muted">{holding.name}</div></td><td>{holding.shares}</td><td>{money(holding.purchasePrice)}</td><td>{money(holding.currentPrice)}</td><td>{money(value)}</td><td className={change < 0 ? 'report-negative' : 'report-positive'}>{signedText(change)}</td></tr>; })}</tbody></table></div></> : <p className="report-empty">No portfolio holdings were recorded. This report does not include market prices or investment recommendations.</p>}</section>
        <section className="report-section-block report-appendix"><div className="report-section-heading"><div><div className="eyebrow">06 / Appendix</div><h3>Transactions in this period</h3></div><span className="report-muted">{reportTransactions.length} rows</span></div>{reportTransactions.length ? <div className="report-table-wrap"><table className="report-table"><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Type</th><th>Amount</th></tr></thead><tbody>{[...reportTransactions].sort((a, b) => a.date.localeCompare(b.date)).map((transaction) => <tr key={transaction.id}><td>{new Date(`${transaction.date}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td><td>{transaction.description}</td><td>{transaction.category}</td><td>{transaction.type}</td><td className={transaction.type === 'Income' ? 'report-positive' : ''}>{transaction.type === 'Income' ? '+' : '−'}{money(transaction.amount)}</td></tr>)}</tbody></table></div> : <p className="report-empty">No transactions to list.</p>}</section>
        <footer className="report-footer"><strong>Method &amp; limitations</strong><p>This report summarizes the transactions and manually entered holdings saved in this browser for the selected period. Monthly totals group entries by calendar month. Category shares use total recorded expenses. Spending flags compare an expense with at least four other entries in the same category using the median threshold. Portfolio values use manually entered prices. This is a personal record, not financial advice. Generated locally by Fin$co on {reportDate}.</p></footer>
      </div>
    </article>
    {toast && <div className="toast"><Check size={15} />{toast}</div>}
  </main>;
}
function PrinterIcon() { return <FileBarChart2 size={17} />; }

const POLICY_LAST_UPDATED = 'December 2, 2026';
const CONTACT_ISSUES_URL = 'https://github.com/nityamnotfound-collab/finsco-personal-finance-analyzer/issues';

function SiteFooter({ className = '' }: { className?: string }) {
  return <footer className={"site-footer " + className}>
    <span>Fin$co · Personal finance, made clearer.</span>
    <nav aria-label="Legal and support links">
      <Link href="/privacy">Privacy</Link>
      <Link href="/terms">Terms</Link>
      <Link href="/contact">Contact</Link>
    </nav>
    <small>Student project · Updated {POLICY_LAST_UPDATED}</small>
  </footer>;
}

type InfoPageKind = 'privacy' | 'terms' | 'contact';
function InfoPage({ kind }: { kind: InfoPageKind }) {
  const isPrivacy = kind === 'privacy';
  const isTerms = kind === 'terms';
  const title = isPrivacy ? 'Privacy, in plain language.' : isTerms ? 'Terms of use.' : 'Talk to the Fin$co project.';
  const intro = isPrivacy
    ? 'This page explains what Fin$co currently keeps in your browser and which services help run the site.'
    : isTerms
      ? 'A few clear ground rules for using Fin$co as a personal finance learning and analysis tool.'
      : 'Found a bug or have a question? Use the project issue page. Please keep private financial details out of public messages.';
  return <main className="page info-page">
    <div className="info-page-top"><Link href="/" className="info-back-link">← Back to Fin$co</Link><span>Last updated {POLICY_LAST_UPDATED}</span></div>
    <div className="eyebrow">{isPrivacy ? 'Your data' : isTerms ? 'Using Fin$co' : 'Support'}</div>
    <h1>{title}</h1>
    <p className="subhead info-intro">{intro}</p>
    {isPrivacy ? <div className="info-content">
      <section><h2>Where your finance data lives</h2><p>Transactions you add or import, portfolio holdings and saved category corrections are stored in this browser’s local storage. Fin$co uses your signed-in account ID to keep each workspace’s saved entries separate on this device. These entries are not synced to another device, and Fin$co’s current app does not send your ledger or holdings to a Fin$co database.</p><p>Local storage is part of your browser profile; it is not encrypted by Fin$co. Anyone with access to your unlocked browser profile may be able to view it. Use a device you trust and sign out when you are finished.</p></section>
      <section><h2>Sign-in and site hosting</h2><p>Clerk provides sign-in and account management. Vercel hosts the website. These providers may process account, device, connection or request information to provide and protect their services, under their own policies. Fin$co does not ask for bank passwords or connect to a bank account.</p><div className="info-link-row"><a href="https://clerk.com/legal/privacy" target="_blank" rel="noreferrer">Clerk privacy policy ↗</a><a href="https://vercel.com/legal/privacy-notice" target="_blank" rel="noreferrer">Vercel privacy notice ↗</a></div></section>
      <section><h2>Analysis and third parties</h2><p>Fin$co’s totals, charts, category suggestions and review flags are calculated in the browser from the entries you provide. The current app does not send those entries to an AI service, advertising network or analytics service. Analysis can be incomplete or wrong; check important calculations yourself.</p></section>
      <section><h2>Keeping or clearing your data</h2><p>Your data stays in this browser until you remove it. The <strong>Reset</strong> button clears Fin$co’s saved transactions, holdings and category corrections for this signed-in workspace in this browser. It does not delete your Clerk sign-in account or remove information held by service providers. Clearing browser site data also removes the local ledger and may sign you out. Export a CSV first if you want to keep a copy.</p></section>
      <section><h2>Questions or privacy requests</h2><p>Fin$co is a student project and does not currently provide an in-app account deletion or privacy request form. For help, contact the project through the issue page. GitHub issues may be public, so do not include transaction records, passwords, authentication codes or other private information.</p><p>These notes describe the current app as it exists today. If data storage changes, this page should be updated before those changes are presented as live.</p></section>
    </div> : isTerms ? <div className="info-content">
      <section><h2>What Fin$co is for</h2><p>Fin$co helps you organize transactions and explore personal finance patterns for learning and planning. It is not a bank, broker, accountant, tax service or financial adviser. The app does not connect to a bank and does not provide personalized investment, tax or legal advice.</p></section>
      <section><h2>Use your own judgment</h2><p>Charts, category suggestions, unusual-spending flags and summaries are estimates based on the information entered. They can be incomplete or inaccurate. Portfolio prices are entered manually and may be out of date. Verify important figures and make financial decisions with a qualified adult or professional who understands your situation.</p></section>
      <section><h2>Your data and device</h2><p>Ledger entries and holdings are stored in your browser, as described in the <Link href="/privacy">Privacy page</Link>. You are responsible for keeping your device and account access private and for exporting records you want to retain. Reset permanently clears Fin$co’s local financial data for this workspace in this browser.</p></section>
      <section><h2>Respectful, safe use</h2><p>Use Fin$co lawfully and do not try to disrupt the site, access another person’s workspace or upload information you do not have permission to use. If you are under 18, ask a parent or guardian before entering real financial information.</p></section>
      <section><h2>Availability and changes</h2><p>Fin$co is a student project provided for learning and demonstration. Features may change, be unavailable or contain errors. Keep your own copy of any information you need. We may update these terms when the app changes; the date at the top shows the latest edit.</p><p>By using Fin$co, you agree to use it as an informational tool and to check its outputs before relying on them. If you do not agree, stop using the app and clear its local data from the Reset control.</p></section>
    </div> : <div className="info-content contact-content">
      <section><h2>Project support</h2><p>For questions or private support requests, email <a href="mailto:contactfinsco@gmail.co.in">contactfinsco@gmail.co.in</a>. For bugs, you can also use GitHub Issues. Describe what you were trying to do, what happened and the browser you use. A screenshot can help if you remove names, account details, balances and transaction information first.</p><a className="btn btn-primary" href={CONTACT_ISSUES_URL} target="_blank" rel="noreferrer">Open the Fin$co issue page ↗</a></section>
      <section><h2>Please keep private data private</h2><p>The issue page can be visible to the public. Never post a CSV, bank statement, password, sign-in code, API key or unedited screenshot. For a privacy request, describe the request without including financial details.</p></section>
      <section><h2>What to include in a bug report</h2><ul><li>The page where the issue happened.</li><li>The steps that led to it.</li><li>What you expected and what you saw.</li><li>Your browser and device type, if you know them.</li></ul></section>
    </div>}
    <SiteFooter className="info-page-footer" />
  </main>;
}

function NotFound() { return <main className="page"><section className="card empty"><div className="empty-icon"><Gauge size={19} /></div><h2>That view is not on the map.</h2><p>Use the Fin$co navigation to return to your command center.</p><Link className="btn btn-primary" href="/workspace" data-testid="link-return-dashboard"><LayoutDashboard size={14} /> Return to dashboard</Link></section></main>; }

function PublicLanding() {
  return <main className="auth-landing">
    <div className="auth-landing-nav">
      <Link href="/" className="brand auth-brand"><span className="brand-wordmark" role="img" aria-label="Fin$co" /></Link>
      <div className="auth-landing-actions"><Link href="/sign-in" className="auth-text-link">Sign in</Link><Link href="/sign-up" className="btn btn-primary">Create account</Link></div>
    </div>
    <section className="auth-hero">
      <div className="auth-hero-copy">
        <div className="eyebrow">A private view of your money</div>
        <h1>Make your finances easier to understand.</h1>
        <p>Fin$co turns your transaction history into clear patterns, explainable signals, and practical next steps. Create a workspace to keep your analysis in one place.</p>
        <div className="auth-hero-actions"><Link href="/sign-up" className="btn btn-primary">Start your workspace <ArrowUpRight size={15} /></Link><Link href="/sign-in" className="auth-text-link">Already have an account <ArrowUpRight size={14} /></Link></div>
        <div className="auth-hero-note"><ShieldCheck size={14} /><span>Local-first analysis · no bank credentials required</span></div>
      </div>
      <div className="auth-hero-panel">
        <div className="auth-panel-kicker">Your financial signal</div>
        <div className="auth-panel-number">₹28,500</div>
        <div className="auth-panel-caption">monthly income tracked</div>
        <div className="auth-panel-rule" />
        <div className="auth-panel-row"><span>Largest signal</span><strong>Rent · 31%</strong></div>
        <div className="auth-panel-row"><span>Buffer this month</span><strong className="auth-positive">+₹12,840</strong></div>
        <div className="auth-panel-bars"><span style={{ height: '45%' }} /><span style={{ height: '62%' }} /><span style={{ height: '54%' }} /><span style={{ height: '78%' }} /><span style={{ height: '69%' }} /><span style={{ height: '91%' }} /></div>
        <div className="auth-panel-footer"><span>Six month view</span><span>Updated locally</span></div>
      </div>
    </section>
    <SiteFooter className="public-site-footer" />
  </main>;
}

function AuthPage({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const isSignIn = mode === 'sign-in';
  return <main className="auth-page">
    <div className="auth-page-header"><Link href="/" className="brand auth-brand"><span className="brand-wordmark" role="img" aria-label="Fin$co" /></Link><Link href="/" className="auth-back-link">Back to Fin$co</Link></div>
    <div className="auth-card-wrap">
      <div className="auth-card-intro"><div className="eyebrow">{isSignIn ? 'Welcome back' : 'Begin with Fin$co'}</div><h1>{isSignIn ? 'Sign in to your workspace.' : 'Create your workspace.'}</h1><p>{isSignIn ? 'Continue where you left off with your financial analysis.' : 'A private, local-first space for making your money easier to read.'}</p></div>
      {isSignIn ? <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} fallbackRedirectUrl={`${basePath}/workspace`} /> : <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} fallbackRedirectUrl={`${basePath}/workspace`} />}
    </div>
    <SiteFooter className="auth-site-footer" />
  </main>;
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) { const [location] = useLocation(); return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>; }
function WorkspaceRouter() {
  const { isLoaded, isSignedIn } = useUser();
  if (!isLoaded) return <div className="auth-loading"><div className="brand auth-brand"><span className="brand-wordmark" role="img" aria-label="Fin$co" /></div><p>Preparing your workspace…</p></div>;
  if (!isSignedIn) return <Redirect to="/" />;
  return <FinanceProvider><RoutedErrorBoundary><Shell><Switch><Route path="/workspace" component={Dashboard} /><Route path="/transactions" component={AddTransactions} /><Route path="/analyzer" component={ExpenseAnalyzer} /><Route path="/ai-analysis" component={AIAnalysis} /><Route path="/portfolio" component={Portfolio} /><Route path="/insights" component={Insights} /><Route path="/reports" component={Reports} /><Route component={NotFound} /></Switch></Shell></RoutedErrorBoundary></FinanceProvider>;
}
function HomeRedirect() {
  const { isLoaded, isSignedIn } = useUser();
  if (!isLoaded) return <div className="auth-loading"><div className="brand auth-brand"><span className="brand-wordmark" role="img" aria-label="Fin$co" /></div><p>Preparing Fin$co…</p></div>;
  return isSignedIn ? <Redirect to="/workspace" /> : <PublicLanding />;
}
function AppRoutes() {
  return <Switch><Route path="/" component={HomeRedirect} /><Route path="/privacy" component={() => <InfoPage kind="privacy" />} /><Route path="/terms" component={() => <InfoPage kind="terms" />} /><Route path="/contact" component={() => <InfoPage kind="contact" />} /><Route path="/sign-in/*?" component={() => <AuthPage mode="sign-in" />} /><Route path="/sign-up/*?" component={() => <AuthPage mode="sign-up" />} /><Route component={WorkspaceRouter} /></Switch>;
}
function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();
  return <ClerkProvider publishableKey={clerkPubKey} proxyUrl={clerkProxyUrl} appearance={clerkAppearance} signInUrl={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} localization={{ signIn: { start: { title: 'Welcome back', subtitle: 'Sign in to access your workspace' } }, signUp: { start: { title: 'Create your workspace', subtitle: 'Keep your financial signal in one place' } } }} routerPush={(to) => setLocation(stripBase(to))} routerReplace={(to) => setLocation(stripBase(to), { replace: true })}>
    <QueryClientProvider client={queryClient}><AppRoutes /></QueryClientProvider>
  </ClerkProvider>;
}
function App() {
  // Local demo mode bypasses Clerk while keeping the full Clerk setup above
  // intact for later reactivation.
  if (LOCAL_DEMO_MODE) {
    return <ThemeProvider><WouterRouter base={basePath}><QueryClientProvider client={queryClient}><AppRoutes /></QueryClientProvider></WouterRouter></ThemeProvider>;
  }
  return <ThemeProvider><WouterRouter base={basePath}><ClerkProviderWithRoutes /></WouterRouter></ThemeProvider>;
}

export default App;
