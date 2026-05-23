import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { setAuthTokenGetter } from "@workspace/api-client-react";
import { 
  Mail, Eye, EyeOff, X, 
  Github, Twitter, Chrome 
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function LoginPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [, setLocation] = useLocation();

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isLogin) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        
        // Get session to verify user is authenticated
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.access_token) {
          // Set token immediately so API calls work
          setAuthTokenGetter(() => session.access_token);
          setLocation("/");
        }
      } else {
        // No need to check username on Supabase - just try to create the account
        // Backend will validate if username is unique when creating the user record

        const { data: authData, error } = await supabase.auth.signUp({ 
          email, 
          password,
          options: {
            data: {
              username: username.toLowerCase(),
              display_name: displayName,
            }
          }
        });
        if (error) throw error;

        // Create user record in our database
        if (authData.user?.id) {
          try {
            const response = await fetch('/api/auth/register', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                supabaseId: authData.user.id,
                username: username.toLowerCase(),
                displayName,
                email
              })
            });
            if (!response.ok) {
              try {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to create user record');
              } catch (parseErr) {
                // If response body is empty or invalid JSON
                throw new Error(`Registration failed with status ${response.status}`);
              }
            }
          } catch (err: any) {
            console.error('Failed to create user record:', err);
            throw err;
          }
        }

        // Now automatically sign them in after signup
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password
        });
        
        if (signInError) {
          toast.error("Account created! Please log in with your credentials.");
          // Redirect to login so they can enter credentials
          setEmail(email);
          setPassword(password);
          setIsLogin(true);
          return;
        }

        // If sign in successful, redirect to home
        if (signInData.session?.access_token) {
          // Set token immediately so API calls work
          setAuthTokenGetter(() => signInData.session.access_token);
          toast.success("Welcome! Account created and logged in.");
          setLocation("/");
        }
      }
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: 'github' | 'google') => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({ provider });
      if (error) throw error;
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-[#ffe6e2] to-[#ffccd5] p-4">
      {/* Main Card */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-[950px] h-auto md:min-h-[560px] bg-white rounded-[30px] shadow-[0_20px_50px_rgba(255,154,158,0.15)] flex flex-col md:flex-row overflow-hidden relative"
      >
        {/* Left Side: Illustration */}
        <div 
          className="hidden md:block w-[45%] h-full min-h-[560px] bg-[#fff0ef] rounded-l-[30px] relative overflow-hidden"
          style={{
            backgroundImage: "url('https://cdn.dribbble.com/userupload/12426546/file/original-c1141e517b6528ed41375d95dfea6a21.jpg?resize=2048x1536&vertical=center')",
            backgroundSize: "240%",
            backgroundPosition: "20% 25%",
            backgroundRepeat: "no-repeat"
          }}
        />

        {/* Right Side: Form */}
        <div className="w-full md:w-[55%] p-8 md:p-12 flex flex-col justify-center relative">
          <button 
            onClick={() => setLocation("/")}
            className="absolute top-8 right-8 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>

          <div className="mb-8 text-center">
            <h2 className="text-3xl font-bold text-slate-800 mb-2">
              {isLogin ? "Login" : "Join SOTA Chat"}
            </h2>
            <p className="text-sm text-slate-500">
              {isLogin ? "Welcome back! Please enter your details." : "Create an account to start sharing."}
            </p>
          </div>

          <div className="space-y-5">
            <AnimatePresence mode="wait">
              {!isLogin && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-5 overflow-hidden"
                >
                  {/* Name Input */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700 ml-1">Full Name</label>
                    <div className={cn(
                      "flex items-center gap-3 px-4 py-3 border rounded-xl transition-all duration-200 focus-within:border-[#ff7675] focus-within:ring-2 focus-within:ring-[#ff7675]/10",
                      "bg-white border-slate-200"
                    )}>
                      <Mail className="w-5 h-5 text-slate-400 invisible absolute" />
                      <div className="w-5 h-5 flex items-center justify-center">
                        <span className="text-slate-400 font-bold">Aa</span>
                      </div>
                      <div className="w-[1px] h-5 bg-slate-200" />
                      <input 
                        type="text" 
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="John Doe"
                        className="flex-1 bg-transparent border-none outline-none text-sm placeholder:text-slate-400"
                        required={!isLogin}
                      />
                    </div>
                  </div>

                  {/* Username Input */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700 ml-1">Username</label>
                    <div className={cn(
                      "flex items-center gap-3 px-4 py-3 border rounded-xl transition-all duration-200 focus-within:border-[#ff7675] focus-within:ring-2 focus-within:ring-[#ff7675]/10",
                      "bg-white border-slate-200"
                    )}>
                      <div className="w-5 h-5 flex items-center justify-center">
                        <span className="text-slate-400 font-bold">@</span>
                      </div>
                      <div className="w-[1px] h-5 bg-slate-200" />
                      <input 
                        type="text" 
                        value={username}
                        onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))}
                        placeholder="username"
                        className="flex-1 bg-transparent border-none outline-none text-sm placeholder:text-slate-400"
                        required={!isLogin}
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Email Input */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700 ml-1">Email</label>
              <div className={cn(
                "flex items-center gap-3 px-4 py-3 border rounded-xl transition-all duration-200 focus-within:border-[#ff7675] focus-within:ring-2 focus-within:ring-[#ff7675]/10",
                "bg-white border-slate-200"
              )}>
                <Mail className="w-5 h-5 text-slate-400" />
                <div className="w-[1px] h-5 bg-slate-200" />
                <input 
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="flex-1 bg-transparent border-none outline-none text-sm placeholder:text-slate-400"
                  required
                />
              </div>
            </div>

            {/* Password Input */}
            <div className="space-y-2">
              <div className="flex justify-between items-center px-1">
                <label className="text-sm font-medium text-slate-700">Password</label>
                {isLogin && (
                  <button type="button" className="text-xs font-semibold text-[#ff7675] hover:underline">
                    Forgot Password?
                  </button>
                )}
              </div>
              <div className={cn(
                "flex items-center gap-3 px-4 py-3 border rounded-xl transition-all duration-200 focus-within:border-[#ff7675] focus-within:ring-2 focus-within:ring-[#ff7675]/10",
                "bg-white border-slate-200"
              )}>
                <button 
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
                <div className="w-[1px] h-5 bg-slate-200" />
                <input 
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="flex-1 bg-transparent border-none outline-none text-sm placeholder:text-slate-400"
                  required
                />
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => handleAuth(e as any)}
              disabled={loading}
              className={cn(
                "w-full py-3.5 rounded-xl bg-[#ff7675] text-white font-bold transition-all shadow-lg hover:shadow-[#ff7675]/20",
                "hover:bg-[#ff6b6b] active:scale-[0.98] disabled:opacity-50"
              )}
            >
              {loading ? "Processing..." : isLogin ? "Log In" : "Sign Up"}
            </button>

            <div className="relative my-8">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-slate-100" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-4 text-slate-400 font-medium">Or Continue With</span>
              </div>
            </div>

            <div className="flex justify-center gap-4">
              <button 
                type="button"
                onClick={() => handleOAuth('google' as any)}
                className="w-12 h-12 rounded-full border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition-colors"
              >
                <Chrome className="w-5 h-5 text-[#EA4335]" />
              </button>
              <button 
                type="button"
                onClick={() => handleOAuth('github')}
                className="w-12 h-12 rounded-full border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition-colors"
              >
                <Github className="w-5 h-5 text-slate-900" />
              </button>
              <button 
                type="button"
                className="w-12 h-12 rounded-full border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition-colors"
              >
                <Twitter className="w-5 h-5 text-[#1DA1F2]" />
              </button>
            </div>

            <p className="text-center text-sm text-slate-500 pt-4">
              {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
              <button
                type="button"
                onClick={() => setIsLogin(!isLogin)}
                className="font-bold text-slate-800 hover:underline transition-all"
              >
                {isLogin ? "Sign Up here" : "Log In here"}
              </button>
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
