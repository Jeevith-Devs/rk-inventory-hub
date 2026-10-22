import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { Loader2, Eye, EyeOff } from 'lucide-react';

const signupSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password is required'),
});

type SignupFormData = z.infer<typeof signupSchema>;
type LoginFormData = z.infer<typeof loginSchema>;

export default function Auth() {
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();

  const signupForm = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
    },
  });

  const loginForm = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const handleSignup = async (data: SignupFormData) => {
    setIsLoading(true);
    const fullName = `${data.firstName} ${data.lastName}`.trim();
    const { error } = await signUp(data.email, data.password, fullName);
    setIsLoading(false);

    if (error) {
      let message = error.message;
      if (message.includes('already registered')) {
        message = 'This email is already registered. Please log in instead.';
      }
      toast({
        title: 'Signup Failed',
        description: message,
        variant: 'destructive',
      });
    } else {
      toast({
        title: 'Account Created',
        description: 'You can now log in with your credentials.',
      });
      navigate('/dashboard');
    }
  };

  const handleLogin = async (data: LoginFormData) => {
    setIsLoading(true);
    const { error } = await signIn(data.email, data.password);
    setIsLoading(false);

    if (error) {
      toast({
        title: 'Login Failed',
        description: error.message,
        variant: 'destructive',
      });
    } else {
      navigate('/dashboard');
    }
  };

  return (
    <div className="min-h-screen bg-[#080C14] text-slate-100 flex flex-col justify-center items-center p-4 sm:p-6 relative overflow-hidden font-sans">
      {/* Ambient background glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-[#00A3FF]/10 rounded-full blur-[140px] pointer-events-none" />

      {/* Main Form Container */}
      <div className="w-full max-w-[460px] z-10">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center mb-4 transition-transform hover:scale-105">
            <img src="/logo1.png" alt="RK Enterprises" className="h-14 sm:h-16 w-auto object-contain drop-shadow-md" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            RK ENTERPRISES
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 font-medium">
            Inventory Management System
          </p>
        </div>

        {/* Form Card */}
        <div className="bg-[#0B0F19] border border-white/10 rounded-[28px] sm:rounded-[32px] p-6 sm:p-9 shadow-2xl backdrop-blur-xl">
          {mode === 'signup' ? (
            /* Sign Up Form exactly matching reference screenshot */
            <form onSubmit={signupForm.handleSubmit(handleSignup)} className="space-y-5">
              {/* First Name & Last Name (Side by Side) */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs sm:text-sm font-medium text-slate-200 block">
                    First Name
                  </label>
                  <input
                    type="text"
                    placeholder="eg. John"
                    {...signupForm.register('firstName')}
                    className="w-full h-12 sm:h-13 rounded-2xl border border-white/10 bg-[#161922] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 transition-all"
                  />
                  {signupForm.formState.errors.firstName && (
                    <p className="text-xs text-rose-400 mt-1">
                      {signupForm.formState.errors.firstName.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs sm:text-sm font-medium text-slate-200 block">
                    Last Name
                  </label>
                  <input
                    type="text"
                    placeholder="eg. Francisco"
                    {...signupForm.register('lastName')}
                    className="w-full h-12 sm:h-13 rounded-2xl border border-white/10 bg-[#161922] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 transition-all"
                  />
                  {signupForm.formState.errors.lastName && (
                    <p className="text-xs text-rose-400 mt-1">
                      {signupForm.formState.errors.lastName.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Email */}
              <div className="space-y-1.5">
                <label className="text-xs sm:text-sm font-medium text-slate-200 block">
                  Email
                </label>
                <input
                  type="email"
                  placeholder="eg. johnfrans@gmail.com"
                  {...signupForm.register('email')}
                  className="w-full h-12 sm:h-13 rounded-2xl border border-white/10 bg-[#161922] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 transition-all"
                />
                {signupForm.formState.errors.email && (
                  <p className="text-xs text-rose-400 mt-1">
                    {signupForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              {/* Password with Eye Toggle & Helper */}
              <div className="space-y-1.5">
                <label className="text-xs sm:text-sm font-medium text-slate-200 block">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    {...signupForm.register('password')}
                    className="w-full h-12 sm:h-13 rounded-2xl border border-white/10 bg-[#161922] pl-4 pr-11 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors p-1"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {signupForm.formState.errors.password ? (
                  <p className="text-xs text-rose-400 mt-1">
                    {signupForm.formState.errors.password.message}
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 mt-1 font-normal">
                    Must be at least 8 characters.
                  </p>
                )}
              </div>

              {/* Submit Pill Button (White button with bold black text) */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-12 sm:h-13 rounded-full bg-white hover:bg-slate-100 text-slate-950 font-bold text-sm tracking-wide shadow-xl active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isLoading && <Loader2 className="h-4 w-4 animate-spin text-slate-950" />}
                  <span>Sign Up</span>
                </button>
              </div>

              {/* Switch to Login footer */}
              <p className="text-center text-xs text-slate-400 pt-2 font-normal">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setShowPassword(false);
                  }}
                  className="text-white font-bold hover:underline ml-1"
                >
                  Log in
                </button>
              </p>
            </form>
          ) : (
            /* Log in Form */
            <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-5">
              {/* Email */}
              <div className="space-y-1.5">
                <label className="text-xs sm:text-sm font-medium text-slate-200 block">
                  Email
                </label>
                <input
                  type="email"
                  placeholder="eg. johnfrans@gmail.com"
                  {...loginForm.register('email')}
                  className="w-full h-12 sm:h-13 rounded-2xl border border-white/10 bg-[#161922] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 transition-all"
                />
                {loginForm.formState.errors.email && (
                  <p className="text-xs text-rose-400 mt-1">
                    {loginForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              {/* Password with Eye Toggle */}
              <div className="space-y-1.5">
                <label className="text-xs sm:text-sm font-medium text-slate-200 block">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    {...loginForm.register('password')}
                    className="w-full h-12 sm:h-13 rounded-2xl border border-white/10 bg-[#161922] pl-4 pr-11 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors p-1"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {loginForm.formState.errors.password && (
                  <p className="text-xs text-rose-400 mt-1">
                    {loginForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              {/* Submit Pill Button (White button with bold black text) */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-12 sm:h-13 rounded-full bg-white hover:bg-slate-100 text-slate-950 font-bold text-sm tracking-wide shadow-xl active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isLoading && <Loader2 className="h-4 w-4 animate-spin text-slate-950" />}
                  <span>Log in</span>
                </button>
              </div>

              {/* Switch to Signup footer */}
              <p className="text-center text-xs text-slate-400 pt-2 font-normal">
                Don't have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setShowPassword(false);
                  }}
                  className="text-white font-bold hover:underline ml-1"
                >
                  Sign Up
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
