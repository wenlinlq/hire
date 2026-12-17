import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { SiteNav } from "../../components/site";
import positionApi from "../../api/positionApi";
import teamApi from "../../api/teamApi";
import favoriteApi from "../../api/favoriteApi";
import userApi from "../../api/userApi";
import { deliveryApi } from "../../api/deliveryApi";

const gradeFilters = ["不限", "大一", "大二", "大三", "大四"];

const DEFAULT_CATEGORY = "综合";
const CATEGORY_STORAGE_KEY = "hall_categories";
const SALARY_ALL = "不限薪资";
// 每次加载的岗位数量（滚动触底再加载下一批）
const PAGE_SIZE = 15;
const SALARY_OPTIONS = [
  SALARY_ALL,
  "10K以下",
  "10K-20K",
  "20K-30K",
  "30K以上",
];

interface Job {
  _id: string;
  title: string;
  type: string;
  department: string;
  quota: number;
  salary: string;
  interviewType: string;
  workAddress?: string;
  aiPreInterview: boolean;
  requirements: {
    skills: string[];
    experience: string;
    education: string;
    description: string;
  };
  responsibilities: string[];
  benefits: string[];
  status: string;
  deadline: string;
  viewCount: number;
  applyCount: number;
  createdBy: string;
  teamId: string;
  teamName?: string;
  teamLocation?: string;
  createdAt: string;
  updatedAt: string;
}

// 从详细地址中提取「市·区」用于列表展示，无法解析时返回原地址
function formatAddressShort(address?: string) {
  let text = (address || "").trim();
  if (!text) return "";

  // 工作地址可能保存为“地址名称（详细地址）”，优先取括号内的详细地址
  const bracket = text.match(/[（(]([^）)]+)[）)]/);
  if (bracket) text = bracket[1].trim();

  // 去掉省份 / 自治区 / 特别行政区前缀，便于匹配城市
  const rest = text.replace(
    /[\u4e00-\u9fa5]{2,8}(?:省|自治区|特别行政区)/,
    "",
  );
  // 匹配城市：XX市 / 自治州 / 地区 / 盟
  const cityMatch = rest.match(/([\u4e00-\u9fa5]{2,8}?(?:市|自治州|地区|盟))/);
  const afterCity = cityMatch
    ? rest.slice(rest.indexOf(cityMatch[1]) + cityMatch[1].length)
    : rest;
  // 匹配区县：XX区 / 县 / 旗
  const districtMatch = afterCity.match(/([\u4e00-\u9fa5]{2,8}?(?:区|县|旗))/);

  const parts = [cityMatch?.[1], districtMatch?.[1]].filter(Boolean);
  if (parts.length > 0) {
    return parts.join("·");
  }
  return text;
}

// 岗位分类模糊匹配：岗位名称或工作内容涉及该分类标签即视为同一类
function matchesCategory(job: Job, category: string) {
  if (category === DEFAULT_CATEGORY) return true;
  const key = category.trim().toLowerCase();
  if (!key) return true;

  const targets = [
    job.title,
    job.department,
    job.requirements.description,
    job.requirements.skills.join(" "),
    ...(job.responsibilities || []),
  ]
    .filter(Boolean)
    .map((text) => text.toLowerCase());

  // 1) 分类整体命中
  if (targets.some((text) => text.includes(key))) return true;

  // 2) 模糊命中：分类的任意两字片段出现在岗位名称或工作内容中即算同类
  //    例如“前端开发”可匹配“前端工程师”，也可匹配描述中出现“开发”的岗位
  if (key.length > 2) {
    for (let i = 0; i + 2 <= key.length; i += 1) {
      const fragment = key.slice(i, i + 2);
      if (targets.some((text) => text.includes(fragment))) return true;
    }
  }

  return false;
}

// 解析薪资文本中的数字，支持 15K-25K / 15000-25000 / 1.5万 等写法
function parseSalaryValues(salary: string) {
  const text = salary.toLowerCase().replace(/,/g, "");
  const values: number[] = [];
  const regex = /(\d+(?:\.\d+)?)\s*(k|千|w|万)?/g;
  let matched = regex.exec(text);
  while (matched) {
    let value = Number(matched[1]);
    const unit = matched[2];
    if (unit === "k" || unit === "千") value *= 1000;
    if (unit === "w" || unit === "万") value *= 10000;
    values.push(value);
    matched = regex.exec(text);
  }
  return values;
}

// 薪资筛选：岗位薪资区间与所选档位有交集即算命中
function matchesSalary(salary: string, filter: string) {
  if (filter === SALARY_ALL) return true;

  const buckets: Record<string, [number, number]> = {
    "10K以下": [0, 10000],
    "10K-20K": [10000, 20000],
    "20K-30K": [20000, 30000],
    "30K以上": [30000, Number.POSITIVE_INFINITY],
  };
  const range = buckets[filter];
  if (!range) return true;

  const values = parseSalaryValues(salary);
  if (values.length === 0) return false;

  const min = Math.min(...values);
  const max = Math.max(...values);
  return min <= range[1] && max >= range[0];
}

// 全职 / 实习 / 应届 筛选
function matchesWorkType(job: Job, filter: string) {
  if (!filter) return true;
  if (filter === "全职") {
    return job.type === "full-time" || job.title.includes("全职");
  }
  if (filter === "实习") {
    return job.type === "intern" || job.title.includes("实习");
  }
  if (filter === "应届") {
    return [
      job.title,
      job.requirements.experience,
      job.requirements.education,
      job.requirements.description,
      ...(job.responsibilities || []),
    ]
      .join("")
      .includes("应届");
  }
  return true;
}

function FavoriteIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      className={`h-5 w-5 ${filled ? "fill-primary-500 text-primary-500" : "fill-none text-neutral-400"}`}
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
        d="M11.995 21.147l-1.465-1.333C5.4 15.153 2 12.066 2 8.275 2 5.188 4.42 2.75 7.5 2.75c1.74 0 3.41.808 4.495 2.082C13.09 3.558 14.76 2.75 16.5 2.75c3.08 0 5.5 2.438 5.5 5.525 0 3.791-3.4 6.878-8.53 11.539l-1.475 1.333Z"
      />
    </svg>
  );
}

function Hall() {
  const [keyword, setKeyword] = useState("");
  const [jobType, setJobType] = useState("全部类型");
  const [grade, setGrade] = useState("全部年级");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [favoriteJobs, setFavoriteJobs] = useState<Record<string, boolean>>({});
  const [deliveredJobs, setDeliveredJobs] = useState<Record<string, boolean>>(
    {},
  );
  // 岗位分类：默认“综合”，自定义分类持久化到 localStorage
  const [activeCategory, setActiveCategory] = useState(DEFAULT_CATEGORY);
  const [customCategories, setCustomCategories] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(CATEGORY_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  // 快捷筛选（最新/附近）与城市（手动输入）、薪资筛选
  const [showLatest, setShowLatest] = useState(false);
  const [showNearby, setShowNearby] = useState(false);
  const [cityKeyword, setCityKeyword] = useState("");
  const [salaryFilter, setSalaryFilter] = useState(SALARY_ALL);
  // 全职 / 实习 / 应届筛选（空字符串表示不限）
  const [workType, setWorkType] = useState("");
  // 已加载的岗位数量（滚动触底时递增）
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  // 加载职位数据和收藏状态
  useEffect(() => {
    const fetchJobs = async () => {
      try {
        setLoading(true);
        console.log("开始获取职位数据");
        const response = await positionApi.getPositions();
        console.log("获取职位数据成功:", response);

        // 获取所有团队数据
        const teams = await teamApi.getTeams();
        console.log("获取团队数据成功:", teams);

        // 为每个职位补充团队名称和工作地点
        const jobsWithTeamName = response.map((job) => {
          const team = teams.find((item) => item._id === job.teamId);
          return {
            ...job,
            teamName: team?.name || "未知团队",
            teamLocation: team?.contact?.location || "",
          };
        });

        setJobs(jobsWithTeamName);

        // 初始化收藏状态
        const initialFavorites: Record<string, boolean> = {};
        jobsWithTeamName.forEach((job) => {
          initialFavorites[job._id] = false;
        });

        // 获取用户收藏状态和投递记录
        const currentUser = userApi.getCurrentUser();
        if (currentUser) {
          try {
            // 获取收藏状态
            const favoriteIds = await favoriteApi.getUserFavorites(
              currentUser._id,
            );
            favoriteIds.forEach((id) => {
              initialFavorites[id] = true;
            });

            // 获取投递记录
            const deliveries = await deliveryApi.getUserDeliveries(
              currentUser._id,
            );
            const deliveredJobIds = deliveries.data.map(
              (delivery: any) => delivery.jobId,
            );
            const initialDeliveredJobs: Record<string, boolean> = {};
            deliveredJobIds.forEach((jobId: string) => {
              initialDeliveredJobs[jobId] = true;
            });
            setDeliveredJobs(initialDeliveredJobs);
          } catch (error) {
            console.error("获取用户状态失败:", error);
          }
        }

        setFavoriteJobs(initialFavorites);
      } catch (error) {
        console.error("获取职位数据失败:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchJobs();
  }, []);

  // 分类标签 = 自定义分类 + 职位中出现的部门，去重
  const categories = Array.from(
    new Set([
      ...customCategories,
      ...jobs
        .map((job) => job.department?.trim())
        .filter((department): department is string => Boolean(department)),
    ]),
  );

  const handleAddCategory = () => {
    const name = newCategory.trim();
    if (!name) return;
    if (name !== DEFAULT_CATEGORY && !customCategories.includes(name)) {
      const next = [...customCategories, name];
      setCustomCategories(next);
      localStorage.setItem(CATEGORY_STORAGE_KEY, JSON.stringify(next));
    }
    setActiveCategory(name);
    setNewCategory("");
    setIsAddingCategory(false);
  };

  const filteredJobs = jobs
    .filter((job) => {
      const keywordMatched =
        keyword.trim() === "" ||
        `${job.title}${job.department}${job.requirements.skills.join("")}${job.requirements.description}`.includes(
          keyword.trim(),
        );
      const statusMatched = job.status === "open";
      const categoryMatched = matchesCategory(job, activeCategory);
      const cityText = cityKeyword.trim();
      // 城市筛选优先匹配岗位的工作地址，未设置时回退到团队所在地
      const jobAddress = job.workAddress || job.teamLocation || "";
      const cityMatched = cityText === "" || jobAddress.includes(cityText);
      const salaryMatched = matchesSalary(job.salary, salaryFilter);
      const workTypeMatched = matchesWorkType(job, workType);
      // “附近”只展示有明确工作地点的岗位，配合城市输入可精确到城市
      const nearbyMatched = !showNearby || Boolean(jobAddress);
      return (
        keywordMatched &&
        statusMatched &&
        categoryMatched &&
        cityMatched &&
        salaryMatched &&
        workTypeMatched &&
        nearbyMatched
      );
    })
    // “最新”按发布时间倒序，未开启时保持原有顺序
    .sort((a, b) => {
      if (!showLatest) return 0;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  // 筛选条件变化时重置为第一页
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [
    keyword,
    activeCategory,
    cityKeyword,
    salaryFilter,
    workType,
    showLatest,
    showNearby,
  ]);

  const visibleJobs = filteredJobs.slice(0, visibleCount);
  const hasMore = visibleCount < filteredJobs.length;

  // 触底自动加载下一批
  useEffect(() => {
    if (!hasMore) return;
    const target = loadMoreRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((current) => current + PAGE_SIZE);
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(target);

    return () => observer.disconnect();
  }, [hasMore, visibleCount]);

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-700">
      <SiteNav current="hall" />

      <div className="border-y border-neutral-200 bg-neutral-100">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-2">
              {["全职", "实习", "应届"].map((item) => {
                const isActive = workType === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setWorkType(isActive ? "" : item)}
                    className={`rounded-full border px-4 py-2 text-sm transition-colors ${
                      isActive
                        ? "border-primary-500 bg-primary-500 text-white"
                        : "border-neutral-300 bg-white text-neutral-600 hover:border-primary-400 hover:text-primary-600"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 md:ml-auto">
              <div className="relative w-full md:w-72">
                <input
                  type="text"
                  value={keyword}
                  onChange={(event) => setKeyword(event.target.value)}
                  placeholder="搜索职位、公司、技能"
                  className="w-full rounded-lg border border-neutral-200 py-3 pr-4 pl-10 focus:border-transparent focus:ring-2 focus:ring-primary-500 focus:outline-none"
                />
                <svg
                  className="absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-neutral-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </div>

              <button
                type="button"
                className="whitespace-nowrap rounded-lg bg-primary-500 px-6 py-3 font-semibold text-white transition-colors hover:bg-primary-600"
              >
                搜索
              </button>
            </div>
          </div>

          <div className="my-5 h-px w-full bg-neutral-200" />

          {/* 岗位分类标签 */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <span className="text-sm text-neutral-500">岗位分类：</span>
              {[DEFAULT_CATEGORY, ...categories].map((category) => {
                const isActive = activeCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setActiveCategory(category)}
                    className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-primary-500 text-white"
                        : "bg-white text-neutral-600 hover:bg-primary-50 hover:text-primary-600"
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>

            {isAddingCategory ? (
              <div className="flex items-center gap-2">
                <input
                  autoFocus
                  value={newCategory}
                  onChange={(event) => setNewCategory(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      handleAddCategory();
                    }
                    if (event.key === "Escape") {
                      setIsAddingCategory(false);
                      setNewCategory("");
                    }
                  }}
                  placeholder="输入分类名称"
                  className="w-32 rounded-full border border-primary-300 px-3 py-1.5 text-sm focus:ring-2 focus:ring-primary-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCategory}
                  className="rounded-full bg-primary-500 px-3 py-1.5 text-sm text-white transition-colors hover:bg-primary-600"
                >
                  确定
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingCategory(false);
                    setNewCategory("");
                  }}
                  className="text-sm text-neutral-500 transition-colors hover:text-neutral-700"
                >
                  取消
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsAddingCategory(true)}
                className="rounded-full border border-dashed border-neutral-300 px-4 py-2 text-sm text-neutral-500 transition-colors hover:border-primary-400 hover:text-primary-600"
              >
                + 新增分类
              </button>
            )}
          </div>

          <div className="my-5 h-px w-full bg-neutral-200" />

          {/* 快捷筛选：最新、附近；右侧为城市输入和薪资选择 */}
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowLatest((current) => !current)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  showLatest
                    ? "bg-primary-500 text-white"
                    : "bg-white text-neutral-600 hover:bg-primary-50 hover:text-primary-600"
                }`}
              >
                最新
              </button>
              <button
                type="button"
                onClick={() => setShowNearby((current) => !current)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  showNearby
                    ? "bg-primary-500 text-white"
                    : "bg-white text-neutral-600 hover:bg-primary-50 hover:text-primary-600"
                }`}
              >
                附近
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={cityKeyword}
                onChange={(event) => setCityKeyword(event.target.value)}
                placeholder="输入城市"
                aria-label="输入城市"
                className="w-32 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:outline-none"
              />
              <select
                value={salaryFilter}
                onChange={(event) => setSalaryFilter(event.target.value)}
                aria-label="选择薪资"
                className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:outline-none"
              >
                {SALARY_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500"></div>
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-neutral-500">暂无职位</p>
            </div>
          ) : (
            visibleJobs.map((job) => (
              <Link
                key={job._id}
                to={`/hall/${job._id}`}
                className="block rounded-xl border border-neutral-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-start">
                  <button
                    type="button"
                    aria-label={
                      favoriteJobs[job._id]
                        ? `取消收藏${job.title}`
                        : `收藏${job.title}`
                    }
                    className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-neutral-100 transition-colors hover:bg-primary-50"
                    onClick={async (e) => {
                      e.preventDefault();
                      const currentUser = userApi.getCurrentUser();
                      if (!currentUser) {
                        alert("请先登录");
                        return;
                      }

                      try {
                        if (favoriteJobs[job._id]) {
                          await favoriteApi.removeFavorite(
                            currentUser._id,
                            job._id,
                          );
                          setFavoriteJobs((current) => ({
                            ...current,
                            [job._id]: false,
                          }));
                        } else {
                          await favoriteApi.addFavorite(
                            currentUser._id,
                            job._id,
                          );
                          setFavoriteJobs((current) => ({
                            ...current,
                            [job._id]: true,
                          }));
                        }
                      } catch (error) {
                        console.error("操作收藏失败:", error);
                        alert("操作收藏失败，请重试");
                      }
                    }}
                  >
                    <FavoriteIcon filled={favoriteJobs[job._id] || false} />
                  </button>

                  <div className="flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-bold text-neutral-800">
                          {job.title}
                        </h3>
                        <p className="mt-1 text-sm text-neutral-500">
                          {job.teamName} · {job.department}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold text-primary-600">
                          {job.interviewType === "online"
                            ? "线上面试"
                            : "线下面试"}
                        </div>
                        {formatAddressShort(
                          job.workAddress || job.teamLocation,
                        ) && (
                          <div className="mt-1 text-xs text-neutral-500">
                            {formatAddressShort(
                              job.workAddress || job.teamLocation,
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {job.requirements.skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded bg-primary-50 px-2 py-1 text-xs text-primary-600"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>

                    <p className="mt-3 text-sm text-neutral-600">
                      {job.requirements.description}
                    </p>

                    <div className="mt-4 flex items-center justify-between">
                      <div className="flex items-center gap-4 text-sm text-neutral-500">
                        <span>
                          {new Date(job.createdAt).toLocaleDateString()}
                        </span>
                        <span>已投递 {job.applyCount}</span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className={`rounded-lg border px-4 py-2 text-sm transition-colors ${
                            favoriteJobs[job._id]
                              ? "border-primary-500 bg-primary-50 text-primary-600"
                              : "border-primary-500 text-primary-600 hover:bg-primary-50"
                          }`}
                          onClick={async (e) => {
                            e.preventDefault();
                            const currentUser = userApi.getCurrentUser();
                            if (!currentUser) {
                              alert("请先登录");
                              return;
                            }

                            try {
                              if (favoriteJobs[job._id]) {
                                await favoriteApi.removeFavorite(
                                  currentUser._id,
                                  job._id,
                                );
                                setFavoriteJobs((current) => ({
                                  ...current,
                                  [job._id]: false,
                                }));
                              } else {
                                await favoriteApi.addFavorite(
                                  currentUser._id,
                                  job._id,
                                );
                                setFavoriteJobs((current) => ({
                                  ...current,
                                  [job._id]: true,
                                }));
                              }
                            } catch (error) {
                              console.error("操作收藏失败:", error);
                              alert("操作收藏失败，请重试");
                            }
                          }}
                        >
                          {favoriteJobs[job._id] ? "已收藏" : "收藏"}
                        </button>
                        {deliveredJobs[job._id] ? (
                          <button
                            type="button"
                            className="rounded-lg bg-green-500 px-4 py-2 text-sm text-white transition-colors hover:bg-green-600"
                            onClick={async (e) => {
                              e.preventDefault();
                              const currentUser = userApi.getCurrentUser();
                              if (!currentUser) {
                                alert("请先登录");
                                return;
                              }

                              try {
                                const resumeId = "60d0fe4f5311236168a109ca";
                                const hasAiPreInterview =
                                  job.aiPreInterview || false;

                                await deliveryApi.createDelivery({
                                  userId: currentUser._id,
                                  jobId: job._id,
                                  resumeId,
                                  hasAiPreInterview,
                                });

                                setJobs((currentJobs) =>
                                  currentJobs.map((currentJob) =>
                                    currentJob._id === job._id
                                      ? {
                                          ...currentJob,
                                          applyCount: currentJob.applyCount + 1,
                                        }
                                      : currentJob,
                                  ),
                                );

                                alert("投递成功！");
                                e.preventDefault();
                              } catch (error) {
                                console.error("投递失败:", error);
                                alert("投递失败，请重试");
                              }
                            }}
                          >
                            再次投递
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="rounded-lg bg-primary-500 px-4 py-2 text-sm text-white transition-colors hover:bg-primary-600"
                            onClick={async (e) => {
                              e.preventDefault();
                              const currentUser = userApi.getCurrentUser();
                              if (!currentUser) {
                                alert("请先登录");
                                return;
                              }

                              try {
                                const resumeId = "60d0fe4f5311236168a109ca";
                                const hasAiPreInterview =
                                  job.aiPreInterview || false;

                                // 确保jobId是字符串格式
                                const jobId =
                                  typeof job._id === "object"
                                    ? job._id.toString()
                                    : job._id;
                                console.log(
                                  "投递职位ID:",
                                  jobId,
                                  "类型:",
                                  typeof jobId,
                                );

                                const response =
                                  await deliveryApi.createDelivery({
                                    userId: currentUser._id,
                                    jobId: jobId,
                                    resumeId,
                                    hasAiPreInterview,
                                  });

                                setDeliveredJobs((current) => ({
                                  ...current,
                                  [job._id]: true,
                                }));

                                setJobs((currentJobs) =>
                                  currentJobs.map((currentJob) =>
                                    currentJob._id === job._id
                                      ? {
                                          ...currentJob,
                                          applyCount: currentJob.applyCount + 1,
                                        }
                                      : currentJob,
                                  ),
                                );

                                alert("投递成功！");
                                e.preventDefault();
                              } catch (error) {
                                console.error("投递失败:", error);
                                alert("投递失败，请重试");
                              }
                            }}
                          >
                            立即投递
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            ))
          )}

          {hasMore ? (
            <div ref={loadMoreRef} className="flex items-center justify-center py-6">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary-500"></div>
            </div>
          ) : (
            filteredJobs.length > PAGE_SIZE && (
              <div className="py-6 text-center text-sm text-neutral-400">
                没有更多职位了
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}

export default Hall;
