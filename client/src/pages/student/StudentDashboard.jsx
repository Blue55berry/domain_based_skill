import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import Navbar from '../../components/Navbar';
import { FiBook, FiAward, FiTrendingUp, FiArrowRight } from 'react-icons/fi';
import { toast } from 'react-toastify';

const StudentDashboard = () => {
    const [domains, setDomains] = useState([]);
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        fetchDashboardData();
    }, []);

    const fetchDashboardData = async () => {
        try {
            const [domainsRes, resultsRes] = await Promise.all([
                api.get('/student/domains'),
                api.get('/student/test/results')
            ]);

            setDomains(domainsRes.data.domains || []);
            setResults(resultsRes.data.results || []);
        } catch (error) {
            toast.error('Failed to load dashboard data');
        } finally {
            setLoading(false);
        }
    };

    const completedDomains = results.filter(r => r.passed).length;
    const totalTests = results.length;
    const averageScore = totalTests > 0
        ? (results.reduce((sum, r) => sum + (r.score / r.totalQuestions) * 100, 0) / totalTests).toFixed(1)
        : 0;

    if (loading) {
        return (
            <>
                <Navbar />
                <div className="min-h-screen flex items-center justify-center">
                    <div className="spinner"></div>
                </div>
            </>
        );
    }

    return (
        <>
            <Navbar />
            <div className="py-8 pt-12">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    {/* Welcome Section */}
                    <div className="mb-10 animate-fade-in text-center md:text-left">
                        <h1 className="text-4xl md:text-5xl font-bold text-white mb-2">
                            Welcome back, <span className="gradient-text">Student</span>
                        </h1>
                        <p className="text-slate-400 text-lg">Your learning journey continues here.</p>
                    </div>

                    {/* Stats Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12 animate-slide-up">
                        <div className="glass-card p-6 card-hover group">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-slate-400 text-sm font-medium uppercase tracking-wider">Domains Completed</p>
                                    <p className="text-4xl font-bold text-white mt-2 group-hover:text-blue-400 transition-colors">{completedDomains}</p>
                                </div>
                                <div className="bg-blue-500/10 p-4 rounded-2xl group-hover:bg-blue-500/20 transition-colors">
                                    <FiAward className="text-blue-400 group-hover:scale-110 transition-transform" size={28} />
                                </div>
                            </div>
                        </div>

                        <div className="glass-card p-6 card-hover group">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-slate-400 text-sm font-medium uppercase tracking-wider">Total Tests</p>
                                    <p className="text-4xl font-bold text-white mt-2 group-hover:text-violet-400 transition-colors">{totalTests}</p>
                                </div>
                                <div className="bg-violet-500/10 p-4 rounded-2xl group-hover:bg-violet-500/20 transition-colors">
                                    <FiBook className="text-violet-400 group-hover:scale-110 transition-transform" size={28} />
                                </div>
                            </div>
                        </div>

                        <div className="glass-card p-6 card-hover group" onClick={() => navigate('/student/certificates')} role="button">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-slate-400 text-sm font-medium uppercase tracking-wider">My Certificates</p>
                                    <p className="text-4xl font-bold text-white mt-2 group-hover:text-emerald-400 transition-colors">View All</p>
                                </div>
                                <div className="bg-emerald-500/10 p-4 rounded-2xl group-hover:bg-emerald-500/20 transition-colors">
                                    <FiAward className="text-emerald-400 group-hover:scale-110 transition-transform" size={28} />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Available Domains */}
                    <div className="mb-12">
                        <h2 className="text-2xl font-bold text-white mb-6 flex items-center">
                            <span className="w-1.5 h-8 bg-blue-500 rounded-full mr-3"></span>
                            Available Domains
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            {domains.map((domain, idx) => {
                                const completed = results.find(r => r.domain === domain.name && r.passed);

                                return (
                                    <div
                                        key={domain._id}
                                        className="glass-card p-6 card-hover cursor-pointer group flex flex-col h-full"
                                        onClick={() => navigate(`/student/test/${domain._id}`)}
                                        style={{ animationDelay: `${idx * 100}ms` }}
                                    >
                                        <div className="text-5xl mb-6 group-hover:scale-110 transition-transform">{domain.icon}</div>
                                        <h3 className="text-xl font-bold text-white mb-2 group-hover:text-blue-400 transition-colors">{domain.name}</h3>
                                        <p className="text-slate-400 text-sm mb-6 flex-grow">{domain.description}</p>

                                        {completed ? (
                                            <div className="flex items-center justify-between mt-auto pt-4 border-t border-slate-700/50">
                                                <span className="badge badge-success">Completed</span>
                                                <span className="text-sm font-bold text-emerald-400">
                                                    {((completed.score / completed.totalQuestions) * 100).toFixed(0)}%
                                                </span>
                                            </div>
                                        ) : (
                                            <div className="mt-auto pt-4 border-t border-slate-700/50 flex items-center justify-between text-blue-400 font-medium group-hover:translate-x-1 transition-transform">
                                                <span>Start Test</span>
                                                <FiArrowRight />
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Recent Activity */}
                    {results.length > 0 && (
                        <div className="animate-slide-up">
                            <h2 className="text-2xl font-bold text-white mb-6 flex items-center">
                                <span className="w-1.5 h-8 bg-violet-500 rounded-full mr-3"></span>
                                Recent Activity
                            </h2>
                            <div className="glass-card overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="min-w-full divide-y divide-slate-700/50">
                                        <thead className="bg-slate-800/50">
                                            <tr>
                                                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                                                    Domain
                                                </th>
                                                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                                                    Score
                                                </th>
                                                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                                                    Status
                                                </th>
                                                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                                                    Date
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-700/50">
                                            {results.slice(0, 5).map((result, index) => (
                                                <tr key={index} className="hover:bg-white/5 transition-colors">
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div className="text-sm font-medium text-white flex items-center">
                                                            <span className="mr-2">{domains.find(d => d.name === result.domain)?.icon || '📝'}</span>
                                                            {result.domain}
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div className="text-sm font-medium text-slate-300">
                                                            {result.score}/{result.totalQuestions}
                                                            <span className="ml-2 text-xs text-slate-500">
                                                                ({((result.score / result.totalQuestions) * 100).toFixed(0)}%)
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <span className={`badge ${result.passed ? 'badge-success' : 'badge-danger'}`}>
                                                            {result.passed ? 'Passed' : 'Failed'}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-400">
                                                        {new Date(result.dateCompleted).toLocaleDateString(undefined, {
                                                            year: 'numeric',
                                                            month: 'short',
                                                            day: 'numeric'
                                                        })}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
};

export default StudentDashboard;
