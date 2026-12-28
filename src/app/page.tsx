
"use client";

import NotificationButton from "@/components/NotificationButton";
import { useEffect, useState, FormEvent, ReactNode } from "react";

import {
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock3,
  ListTodo,
  LogOut,
  Plus,
  Trash2,
  Pencil,
  X,
  Search,
  Filter,
  ArrowUpDown,
} from "lucide-react";

import { supabase } from "@/lib/supabase";

type Task = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  priority: "low" | "medium" | "high";
  category: "Study" | "Work" | "Personal" | "Shopping" | "Other";
  completed: boolean;
  created_at: string;
};

type SortOption = "newest" | "oldest" | "dueDate" | "priority";
type StatusOption = "All" | "Pending" | "Completed";

const categories = [
  "Study",
  "Work",
  "Personal",
  "Shopping",
  "Other",
] as const;

export default function Home() {
  const [session, setSession] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("23:59");

  const [priority, setPriority] =
    useState<"low" | "medium" | "high">("medium");

  const [category, setCategory] =
    useState<Task["category"]>("Personal");

  const [editingTaskId, setEditingTaskId] =
    useState<string | null>(null);

  const [savingTask, setSavingTask] = useState(false);

  // Search, Filter and Sorting
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [sortBy, setSortBy] = useState<SortOption>("newest");

  const [selectedStatus, setSelectedStatus] =
    useState<StatusOption>("All");

  // Authentication
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [formLoading, setFormLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Authentication session
  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;

      if (error) setError(error.message);

      setSession(data.session);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Load tasks
  async function loadTasks() {
    setTasksLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setError(error.message);
    } else {
      setTasks((data ?? []) as Task[]);
    }

    setTasksLoading(false);
  }

  useEffect(() => {
    if (session?.user) {
      loadTasks();
    } else {
      setTasks([]);
    }
  }, [session?.user?.id]);

  // Login and Signup
  async function handleAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setFormLoading(true);
    setError("");
    setMessage("");

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
        });

        if (error) throw error;

        if (!data.session) {
          setMessage(
            "Account created. Please confirm your email, then login."
          );
        } else {
          setMessage("Account created successfully!");
        }
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setFormLoading(false);
    }
  }

  // Reset task form
  function resetTaskForm() {
    setTitle("");
    setDescription("");
    setDueDate("");
    setDueTime("23:59");
    setPriority("medium");
    setCategory("Personal");
    setEditingTaskId(null);
  }

  // Add or Update Task
  async function addTask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!title.trim() || !session?.user || savingTask) return;

    setSavingTask(true);
    setError("");

    try {
      const taskData = {
        title: title.trim(),
        description: description.trim() || null,

        due_date: dueDate
          ? new Date(
              `${dueDate}T${dueTime || "23:59"}:00`
            ).toISOString()
          : null,

        priority,
        category,
      };

      if (editingTaskId) {
        const { data, error } = await supabase
          .from("tasks")
          .update({
            ...taskData,
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingTaskId)
          .select()
          .single();

        if (error) throw error;

        setTasks((previous) =>
          previous.map((task) =>
            task.id === editingTaskId ? (data as Task) : task
          )
        );
      } else {
        const { data, error } = await supabase
          .from("tasks")
          .insert({
            ...taskData,
            user_id: session.user.id,
          })
          .select()
          .single();

        if (error) throw error;

        setTasks((previous) => [data as Task, ...previous]);
      }

      resetTaskForm();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Unable to save task."
      );
    } finally {
      setSavingTask(false);
    }
  }

  // Edit Task
  function startEditing(task: Task) {
    setEditingTaskId(task.id);
    setTitle(task.title);
    setDescription(task.description ?? "");

    if (task.due_date) {
      const taskDate = new Date(task.due_date);

      setDueDate(
        `${taskDate.getFullYear()}-${String(
          taskDate.getMonth() + 1
        ).padStart(2, "0")}-${String(
          taskDate.getDate()
        ).padStart(2, "0")}`
      );

      setDueTime(
        `${String(taskDate.getHours()).padStart(
          2,
          "0"
        )}:${String(taskDate.getMinutes()).padStart(2, "0")}`
      );
    } else {
      setDueDate("");
      setDueTime("23:59");
    }

    setPriority(task.priority);
    setCategory(task.category);
    setError("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // Complete or Pending
  async function toggleTask(task: Task) {
    setError("");

    const { error } = await supabase
      .from("tasks")
      .update({
        completed: !task.completed,
        updated_at: new Date().toISOString(),
      })
      .eq("id", task.id);

    if (error) {
      setError(error.message);
      return;
    }

    setTasks((previous) =>
      previous.map((item) =>
        item.id === task.id
          ? { ...item, completed: !item.completed }
          : item
      )
    );
  }

  // Delete Task
  async function deleteTask(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this task?"
    );

    if (!confirmed) return;

    setError("");

    const { error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", id);

    if (error) {
      setError(error.message);
      return;
    }

    setTasks((previous) =>
      previous.filter((task) => task.id !== id)
    );

    if (editingTaskId === id) {
      resetTaskForm();
    }
  }

  // Logout
  async function logout() {
    const { error } = await supabase.auth.signOut();

    if (error) setError(error.message);
  }

  // Statistics
  const completedTasks = tasks.filter(
    (task) => task.completed
  ).length;

  const pendingTasks = tasks.length - completedTasks;

  const progress = tasks.length
    ? Math.round((completedTasks / tasks.length) * 100)
    : 0;

  // Check overdue task using exact date and time
  function isOverdue(task: Task) {
    if (!task.due_date || task.completed) {
      return false;
    }

    return new Date(task.due_date).getTime() < Date.now();
  }

  // Search, Category and Status Filter
  const filteredTasks = tasks.filter((task) => {
    const query = searchQuery.trim().toLowerCase();

    const matchesSearch =
      task.title.toLowerCase().includes(query) ||
      (task.description ?? "").toLowerCase().includes(query);

    const matchesCategory =
      selectedCategory === "All" ||
      task.category === selectedCategory;

    const matchesStatus =
      selectedStatus === "All" ||
      (selectedStatus === "Pending" && !task.completed) ||
      (selectedStatus === "Completed" && task.completed);

    return matchesSearch && matchesCategory && matchesStatus;
  });

  // Sorting
  const sortedTasks = [...filteredTasks].sort((a, b) => {
    switch (sortBy) {
      case "newest":
        return (
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime()
        );

      case "oldest":
        return (
          new Date(a.created_at).getTime() -
          new Date(b.created_at).getTime()
        );

      case "dueDate":
        if (!a.due_date && !b.due_date) return 0;
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;

        return (
          new Date(a.due_date).getTime() -
          new Date(b.due_date).getTime()
        );

      case "priority": {
        const priorityOrder = {
          high: 3,
          medium: 2,
          low: 1,
        };

        return (
          priorityOrder[b.priority] -
          priorityOrder[a.priority]
        );
      }

      default:
        return 0;
    }
  });

  // Clear all filters
  function clearFilters() {
    setSearchQuery("");
    setSelectedCategory("All");
    setSelectedStatus("All");
  }

  const hasActiveFilters =
    searchQuery !== "" ||
    selectedCategory !== "All" ||
    selectedStatus !== "All";

  // Loading Screen
  if (authLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-white">
        Loading MyDay...
      </main>
    );
  }

  // Login / Signup Screen
  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 p-4 sm:p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-8">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-2xl font-bold text-white">
              M
            </div>

            <h1 className="text-3xl font-bold text-white">
              MyDay
            </h1>

            <p className="mt-2 text-sm text-slate-400">
              Plan your day. Stay focused. Get things done.
            </p>
          </div>

          <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => {
                setIsLogin(true);
                setError("");
                setMessage("");
              }}
              className={`rounded-lg py-2 font-medium ${
                isLogin
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400"
              }`}
            >
              Login
            </button>

            <button
              type="button"
              onClick={() => {
                setIsLogin(false);
                setError("");
                setMessage("");
              }}
              className={`rounded-lg py-2 font-medium ${
                !isLogin
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400"
              }`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleAuth} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Email
              </label>

              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-w-0 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Password
              </label>

              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full min-w-0 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-indigo-500"
              />
            </div>

            {error && (
              <p className="break-words text-sm text-red-400">
                {error}
              </p>
            )}

            {message && (
              <p className="break-words text-sm text-green-400">
                {message}
              </p>
            )}

            <button
              disabled={formLoading}
              className="w-full rounded-xl bg-indigo-600 py-3 font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {formLoading
                ? "Please wait..."
                : isLogin
                ? "Login to MyDay"
                : "Create Account"}
            </button>
          </form>
        </div>
      </main>
    );
  }

  // Main Dashboard
  return (
    <main className="min-h-screen overflow-x-hidden bg-slate-950 p-3 text-white sm:p-6 lg:p-8">
      <div className="mx-auto w-full max-w-5xl">

        {/* Header */}
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 sm:mb-10">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-xl font-bold sm:h-12 sm:w-12">
              M
            </div>

            <div className="min-w-0">
              <h1 className="text-xl font-bold sm:text-2xl">
                MyDay
              </h1>

              <p className="text-xs text-slate-400 sm:text-sm">
                Your personal workspace
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <NotificationButton />

            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-2 rounded-xl border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 sm:px-4"
            >
              <LogOut size={17} />
              Logout
            </button>
          </div>
        </header>

        {/* Welcome */}
        <section className="mb-7 sm:mb-8">
          <p className="text-sm text-indigo-400">
            YOUR PRODUCTIVITY SPACE
          </p>

          <h2 className="mt-2 text-3xl font-bold sm:text-4xl">
            Welcome back!
          </h2>

          <p className="mt-2 break-all text-sm text-slate-400">
            {session.user.email}
          </p>
        </section>

        {/* Error */}
        {error && (
          <p className="mb-5 break-words rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </p>
        )}

        {/* Statistics */}
        <section className="mb-7 grid grid-cols-1 gap-3 sm:mb-8 sm:grid-cols-3 sm:gap-4">
          <StatCard
            label="Total Tasks"
            value={tasks.length}
            icon={<ListTodo />}
          />

          <StatCard
            label="Pending"
            value={pendingTasks}
            icon={<Clock3 />}
          />

          <StatCard
            label="Completed"
            value={completedTasks}
            icon={<CheckCircle2 />}
          />
        </section>

        {/* Daily Progress */}
        <section className="mb-7 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:mb-8 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold sm:text-lg">
              Daily Progress
            </h3>

            <span className="text-sm text-indigo-400">
              {progress}%
            </span>
          </div>

          <div className="h-3 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-indigo-500 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>

          <p className="mt-3 text-xs text-slate-400 sm:text-sm">
            {completedTasks} of {tasks.length} tasks completed
          </p>
        </section>

        {/* Add / Edit Task */}
        <section className="mb-7 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:mb-8 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-base font-semibold sm:text-lg">
              {editingTaskId ? (
                <Pencil size={20} className="shrink-0 text-indigo-400" />
              ) : (
                <Plus size={20} className="shrink-0 text-indigo-400" />
              )}

              {editingTaskId ? "Edit Task" : "Add New Task"}
            </h3>

            {editingTaskId && (
              <button
                type="button"
                onClick={resetTaskForm}
                className="flex shrink-0 items-center gap-1 text-sm text-slate-400 hover:text-white"
              >
                <X size={16} />
                Cancel
              </button>
            )}
          </div>

          <form onSubmit={addTask} className="space-y-4">
            {/* Task Title */}
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What do you need to do?"
              required
              className="w-full min-w-0 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-indigo-500"
            />

            {/* Description */}
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add a description (optional)"
              rows={3}
              className="w-full min-w-0 resize-y rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-indigo-500"
            />

            {/* Responsive Form Grid */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

              {/* Due Date */}
              <div className="min-w-0">
                <label className="mb-2 block text-sm text-slate-400">
                  Due Date
                </label>
                

              <input
  type="date"
  value={dueDate}
  onChange={(e) => setDueDate(e.target.value)}
  className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white"
/>
              </div>

              {/* Due Time */}
              <div className="min-w-0">
                <label className="mb-2 block text-sm text-slate-400">
                  Due Time
                </label>

                <input
                  type="time"
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                  className="w-full min-w-0 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm text-white outline-none focus:border-indigo-500"
                />
              </div>

              {/* Priority */}
              <div className="min-w-0">
                <label className="mb-2 block text-sm text-slate-400">
                  Priority
                </label>

                <select
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as Task["priority"])
                  }
                  className="w-full min-w-0 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-indigo-500"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>

              {/* Category */}
              <div className="min-w-0">
                <label className="mb-2 block text-sm text-slate-400">
                  Category
                </label>

                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as Task["category"])
                  }
                  className="w-full min-w-0 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-indigo-500"
                >
                  {categories.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Submit Button */}
            <button
              disabled={savingTask}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {editingTaskId ? (
                <Pencil size={18} />
              ) : (
                <Plus size={18} />
              )}

              {savingTask
                ? "Saving..."
                : editingTaskId
                ? "Update Task"
                : "Add Task"}
            </button>

            {editingTaskId && (
              <button
                type="button"
                onClick={resetTaskForm}
                className="w-full rounded-xl border border-slate-700 py-3 text-slate-300 hover:bg-slate-800"
              >
                Cancel Editing
              </button>
            )}
          </form>
        </section>

        {/* My Tasks */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold">
              My Tasks
            </h3>

            <span className="text-xs text-slate-400 sm:text-sm">
              Showing {sortedTasks.length} of {tasks.length} tasks
            </span>
          </div>

          {/* Search, Category, Sorting and Status */}
          <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">

            {/* Search */}
            <div className="relative min-w-0">
              <Search
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
              />

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks..."
                className="w-full min-w-0 rounded-xl border border-slate-700 bg-slate-800 py-3 pl-11 pr-4 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>

            {/* Category Filter */}
            <div className="relative min-w-0">
              <Filter
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
              />

              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full min-w-0 appearance-none rounded-xl border border-slate-700 bg-slate-800 py-3 pl-11 pr-4 text-sm text-white outline-none focus:border-indigo-500"
              >
                <option value="All">All Categories</option>

                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            {/* Sorting */}
            <div className="relative min-w-0">
              <ArrowUpDown
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
              />

              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as SortOption)
                }
                className="w-full min-w-0 appearance-none rounded-xl border border-slate-700 bg-slate-800 py-3 pl-11 pr-4 text-sm text-white outline-none focus:border-indigo-500"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="dueDate">Due Date</option>
                <option value="priority">Priority: High to Low</option>
              </select>
            </div>

            {/* Status Filter */}
            <div className="relative min-w-0">
              <CheckCircle2
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
              />

              <select
                value={selectedStatus}
                onChange={(e) =>
                  setSelectedStatus(e.target.value as StatusOption)
                }
                className="w-full min-w-0 appearance-none rounded-xl border border-slate-700 bg-slate-800 py-3 pl-11 pr-4 text-sm text-white outline-none focus:border-indigo-500"
              >
                <option value="All">All Tasks</option>
                <option value="Pending">Pending</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          {/* Clear Filters */}
          {hasActiveFilters && (
            <div className="mb-4 flex justify-end">
              <button
                type="button"
                onClick={clearFilters}
                className="text-sm text-indigo-400 hover:text-indigo-300"
              >
                Clear Filters
              </button>
            </div>
          )}

          {/* Task List */}
          {tasksLoading ? (
            <p className="py-8 text-center text-slate-400">
              Loading tasks...
            </p>
          ) : sortedTasks.length === 0 ? (
            <div className="py-10 text-center">
              <ListTodo
                className="mx-auto mb-3 text-slate-600"
                size={38}
              />

              <p className="font-medium text-slate-300">
                {tasks.length === 0
                  ? "No tasks yet"
                  : "No matching tasks found"}
              </p>

              <p className="mt-1 text-sm text-slate-500">
                {tasks.length === 0
                  ? "Add your first task above to get started."
                  : "Try another search or filter."}
              </p>

              {tasks.length > 0 && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-3 text-sm text-indigo-400 hover:text-indigo-300"
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {sortedTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950 p-3 sm:flex-row sm:items-start sm:p-4"
                >
                  {/* Complete Button */}
                  <button
                    type="button"
                    onClick={() => toggleTask(task)}
                    aria-label={
                      task.completed ? "Mark as pending" : "Complete task"
                    }
                    className="mt-1 self-start text-indigo-400"
                  >
                    {task.completed ? (
                      <CheckCircle2 size={22} />
                    ) : (
                      <Circle size={22} />
                    )}
                  </button>

                  {/* Task Details */}
                  <div className="min-w-0 flex-1">
                    <p
                      className={`break-words font-medium ${
                        task.completed
                          ? "text-slate-500 line-through"
                          : "text-white"
                      }`}
                    >
                      {task.title}
                    </p>

                    {task.description && (
                      <p className="mt-1 break-words text-sm text-slate-400">
                        {task.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">

                      {/* Due Date */}
                      <span className="flex items-center gap-1">
                        <CalendarDays size={14} />

                        {task.due_date
                          ? new Date(task.due_date).toLocaleDateString()
                          : "No due date"}
                      </span>

                      {/* Due Time */}
                      {task.due_date && (
                        <span className="flex items-center gap-1">
                          <Clock3 size={14} />

                          {new Date(task.due_date).toLocaleTimeString(
                            [],
                            {
                              hour: "2-digit",
                              minute: "2-digit",
                            }
                          )}
                        </span>
                      )}

                      {/* Priority */}
                      <span
                        className={`rounded-full px-2 py-1 ${
                          task.priority === "high"
                            ? "bg-red-500/10 text-red-400"
                            : task.priority === "medium"
                            ? "bg-yellow-500/10 text-yellow-400"
                            : "bg-green-500/10 text-green-400"
                        }`}
                      >
                        {task.priority} priority
                      </span>

                      {/* Category */}
                      <span className="rounded-full bg-indigo-500/10 px-2 py-1 text-indigo-400">
                        {task.category}
                      </span>

                      {/* Status */}
                      <span
                        className={`rounded-full px-2 py-1 ${
                          task.completed
                            ? "bg-green-500/10 text-green-400"
                            : "bg-slate-700 text-slate-300"
                        }`}
                      >
                        {task.completed ? "Completed" : "Pending"}
                      </span>

                      {/* Overdue Indicator */}
                      {isOverdue(task) && (
                        <span className="rounded-full border border-red-500/20 bg-red-500/10 px-2 py-1 font-medium text-red-400">
                          Overdue
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Edit and Delete */}
                  <div className="flex shrink-0 items-center justify-end gap-1 sm:justify-start">
                    <button
                      type="button"
                      onClick={() => startEditing(task)}
                      aria-label="Edit task"
                      className="rounded-lg p-2 text-slate-400 hover:bg-indigo-500/10 hover:text-indigo-400"
                    >
                      <Pencil size={18} />
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      aria-label="Delete task"
                      className="rounded-lg p-2 text-slate-500 hover:bg-red-500/10 hover:text-red-400"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Footer */}
        <footer className="py-8 text-center text-xs text-slate-600 sm:text-sm">
          MyDay · Make every day count.
        </footer>
      </div>
    </main>
  );
}

// Statistics Card
function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between text-sm text-slate-400">
        <span>{label}</span>
        {icon}
      </div>

      <p className="text-3xl font-bold">{value}</p>
    </div>
  );
}
