import React, { useState, useEffect } from 'react';
import { CreditCard, CheckCircle2, XCircle, Loader2, Wallet, History, AlertCircle } from 'lucide-react';

export default function App() {
  const [amount, setAmount] = useState('1000');
  const [phone, setPhone] = useState('255712345678');
  const [name, setName] = useState('John Doe');
  const [email, setEmail] = useState('john@example.com');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  
  const [activeTab, setActiveTab] = useState<'pay' | 'wallet'>('pay');
  const [walletBalance, setWalletBalance] = useState<any>(null);
  const [walletHistory, setWalletHistory] = useState<any[]>([]);
  const [walletLoading, setWalletLoading] = useState(false);

  // Poll for payment status when we have an orderId and it's not completed/failed
  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (orderId && paymentStatus !== 'COMPLETED' && paymentStatus !== 'FAILED') {
      interval = setInterval(async () => {
        try {
          const res = await fetch(`/api/status/${orderId}`);
          
          if (!res.ok) {
            // If the server returns 404, it might have restarted and lost memory.
            // We'll just wait for the next poll or let the user try again.
            return;
          }
          
          const data = await res.json();
          
          if (data.status) {
            setPaymentStatus(data.status);
          }
        } catch (err) {
          // Network error (e.g., server restarting during AI Studio edits)
          // Silently ignore so it retries on the next interval
          console.warn('Polling network error (retrying...):', err);
        }
      }, 3000); // Poll every 3 seconds
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [orderId, paymentStatus]);

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setOrderId(null);
    setPaymentStatus(null);

    try {
      const res = await fetch('/api/pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, phone, name, email })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Payment initiation failed');
      }

      setOrderId(data.orderId);
      setPaymentStatus(data.mongikeResponse?.data?.status || 'PENDING');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchWalletData = async () => {
    setWalletLoading(true);
    try {
      const [balanceRes, historyRes] = await Promise.all([
        fetch('/api/wallet/balance'),
        fetch('/api/wallet/history')
      ]);

      const balanceData = await balanceRes.json();
      const historyData = await historyRes.json();

      if (balanceRes.ok) setWalletBalance(balanceData.data);
      if (historyRes.ok) setWalletHistory(historyData.data || []);
    } catch (err) {
      console.error('Error fetching wallet data:', err);
    } finally {
      setWalletLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'wallet') {
      fetchWalletData();
    }
  }, [activeTab]);

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text-primary)] font-sans">
      <header className="bg-[var(--color-surface)] border-b border-[var(--color-border)] sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-[var(--color-accent)] p-1.5 rounded-md flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-extrabold tracking-tight text-[var(--color-accent)]">Mongike Pay</h1>
          </div>
          <nav className="flex gap-2">
            <button 
              onClick={() => setActiveTab('pay')}
              className={`text-sm font-medium transition-colors px-3 py-1.5 rounded-md ${activeTab === 'pay' ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'}`}
            >
              Checkout
            </button>
            <button 
              onClick={() => setActiveTab('wallet')}
              className={`text-sm font-medium transition-colors px-3 py-1.5 rounded-md ${activeTab === 'wallet' ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'}`}
            >
              Wallet
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {activeTab === 'pay' ? (
          <div className="grid md:grid-cols-2 gap-8">
            <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl p-6 flex flex-col">
              <h2 className="text-base font-semibold mb-5 text-[var(--color-text-primary)]">Initiate Mobile Money Payment</h2>

              <form onSubmit={handlePayment} className="space-y-4">
                <div>
                  <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">Amount (TZS)</label>
                  <input
                    type="number"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] rounded-md px-3 py-3 text-sm text-[var(--color-text-primary)] focus:ring-1 focus:ring-[var(--color-accent)] focus:border-[var(--color-accent)] outline-none transition-all"
                    placeholder="e.g. 1000"
                  />
                </div>
                
                <div>
                  <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">Phone Number</label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] rounded-md px-3 py-3 text-sm text-[var(--color-text-primary)] focus:ring-1 focus:ring-[var(--color-accent)] focus:border-[var(--color-accent)] outline-none transition-all"
                    placeholder="255712345678"
                  />
                  <p className="text-[10px] text-[var(--color-text-muted)] mt-1.5">International format without '+'</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">Name</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] rounded-md px-3 py-3 text-sm text-[var(--color-text-primary)] focus:ring-1 focus:ring-[var(--color-accent)] focus:border-[var(--color-accent)] outline-none transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">Email</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] rounded-md px-3 py-3 text-sm text-[var(--color-text-primary)] focus:ring-1 focus:ring-[var(--color-accent)] focus:border-[var(--color-accent)] outline-none transition-all"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[var(--color-accent)] hover:bg-blue-500 text-white font-semibold py-3.5 px-4 rounded-md transition-colors flex items-center justify-center gap-2 disabled:opacity-70 mt-2"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Pay Now'}
                </button>
              </form>
            </div>

            <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl p-6 flex flex-col justify-center">
              {error && (
                <div className="bg-red-500/10 text-red-500 p-4 rounded-md flex items-start gap-3 mb-6 border border-red-500/20">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-medium text-sm">Payment Failed</h4>
                    <p className="text-xs mt-1 opacity-90">{error}</p>
                  </div>
                </div>
              )}

              {!orderId && !error && (
                <div className="text-center text-[var(--color-text-muted)] flex flex-col items-center">
                  <CreditCard className="w-16 h-16 mb-4 opacity-20" />
                  <p className="text-sm">Fill out the form to initiate a payment.</p>
                </div>
              )}

              {orderId && (
                <div className="text-center space-y-6">
                  <div className="inline-flex items-center justify-center p-4 rounded-full bg-[var(--color-bg)] mb-2">
                    {paymentStatus === 'COMPLETED' ? (
                      <CheckCircle2 className="w-12 h-12 text-[var(--color-success)]" />
                    ) : paymentStatus === 'FAILED' ? (
                      <XCircle className="w-12 h-12 text-red-500" />
                    ) : (
                      <Loader2 className="w-12 h-12 text-[var(--color-pending)] animate-spin" />
                    )}
                  </div>
                  
                  <div>
                    <h3 className="text-lg font-bold text-[var(--color-text-primary)] mb-1">
                      {paymentStatus === 'COMPLETED' ? 'Payment Successful!' : 
                       paymentStatus === 'FAILED' ? 'Payment Failed' : 
                       'Awaiting Payment...'}
                    </h3>
                    <p className="text-[var(--color-text-muted)] text-xs">
                      {paymentStatus === 'COMPLETED' ? 'Your transaction has been verified.' : 
                       paymentStatus === 'FAILED' ? 'The transaction could not be completed.' : 
                       'Please check your phone for the USSD prompt to enter your PIN.'}
                    </p>
                  </div>

                  <div className="bg-[var(--color-bg)] border border-[var(--color-border)] rounded-md p-4 text-left space-y-3 text-sm mt-6">
                    <div className="flex justify-between border-b border-[var(--color-border)] pb-3">
                      <span className="text-[var(--color-text-muted)]">Order ID</span>
                      <span className="font-medium font-mono text-[var(--color-text-primary)]">{orderId}</span>
                    </div>
                    <div className="flex justify-between border-b border-[var(--color-border)] pb-3">
                      <span className="text-[var(--color-text-muted)]">Amount</span>
                      <span className="font-medium text-[var(--color-text-primary)]">{amount} TZS</span>
                    </div>
                    <div className="flex justify-between pt-1">
                      <span className="text-[var(--color-text-muted)]">Status</span>
                      <span className={`font-bold text-[10px] px-2 py-0.5 rounded-full uppercase ${
                        paymentStatus === 'COMPLETED' ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]' : 
                        paymentStatus === 'FAILED' ? 'bg-red-500/10 text-red-500' : 'bg-[var(--color-pending-soft)] text-[var(--color-pending)]'
                      }`}>
                        {paymentStatus || 'PENDING'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold text-[var(--color-text-primary)]">Wallet Dashboard</h2>
                <p className="text-sm text-[var(--color-text-muted)] mt-1">View your Mongike wallet balance and recent transactions.</p>
              </div>
              <button 
                onClick={fetchWalletData}
                className="p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text-primary)] rounded-md transition-colors border border-transparent hover:border-[var(--color-border)]"
                title="Refresh"
              >
                <Loader2 className={`w-5 h-5 ${walletLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl p-6 md:col-span-1 flex flex-col justify-center">
                <div className="flex items-center gap-2 mb-4 text-[var(--color-text-muted)]">
                  <Wallet className="w-4 h-4" />
                  <h3 className="text-xs uppercase tracking-wider font-semibold">Current Balance</h3>
                </div>
                {walletBalance ? (
                  <div>
                    <span className="text-4xl font-bold font-mono text-[var(--color-success)]">{walletBalance.balance}</span>
                    <span className="text-sm text-[var(--color-text-muted)] ml-2">{walletBalance.currency}</span>
                  </div>
                ) : (
                  <p className="text-sm text-[var(--color-text-muted)]">Loading balance...</p>
                )}
              </div>

              <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl p-6 md:col-span-2">
                <div className="flex items-center gap-2 mb-6 text-[var(--color-text-muted)]">
                  <History className="w-4 h-4" />
                  <h3 className="text-xs uppercase tracking-wider font-semibold">Recent Transactions</h3>
                </div>
                
                {walletHistory.length > 0 ? (
                  <div className="space-y-1">
                    {walletHistory.slice(0, 5).map((tx: any) => (
                      <div key={tx.id} className="flex items-center justify-between py-3 border-b border-[var(--color-border)] last:border-0">
                        <div>
                          <p className="font-medium text-sm text-[var(--color-text-primary)]">{tx.type}</p>
                          <p className="text-[11px] text-[var(--color-text-muted)] font-mono mt-1">{tx.id}</p>
                        </div>
                        <div className="text-right">
                          <p className={`font-medium text-sm ${tx.type === 'CREDIT' ? 'text-[var(--color-success)]' : 'text-[var(--color-text-primary)]'}`}>
                            {tx.type === 'CREDIT' ? '+' : '-'}{tx.amount}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-muted)] mt-1">{new Date(tx.created_at).toLocaleDateString()}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-[var(--color-text-muted)] text-sm">
                    <p>No recent transactions found.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
