export const TRIAL_DAYS = 7;
export const TRIAL_TEACHER_SEATS = 1;
export const TRIAL_STUDENT_SEATS = 7;
export const STANDARD_SEAT_LIMIT = 8;
export const PRO_SEAT_LIMIT = 16;
export const STANDARD_MONTHLY_CNY = 49;
export const STANDARD_YEARLY_CNY = 490;
export const PRO_MONTHLY_CNY = 99;
export const PRO_YEARLY_CNY = 990;

export const INDIVIDUAL_PLANS = [
    {
        name: "标准授权",
        tagline: "一个人带一个小班，够用。",
        capacity: STANDARD_SEAT_LIMIT,
        monthly: STANDARD_MONTHLY_CNY,
        yearly: STANDARD_YEARLY_CNY,
        features: ["课程版本与班级教学", "备课、课程送审与章节检测", "Notebook 实训、自动测试与批改", "班级截止时间与学情"],
    },
    {
        name: "专业授权",
        tagline: "教学功能与标准授权相同，可容纳更多账号。",
        capacity: PRO_SEAT_LIMIT,
        monthly: PRO_MONTHLY_CNY,
        yearly: PRO_YEARLY_CNY,
        features: ["课程版本与班级教学", "备课、课程送审与章节检测", "Notebook 实训、自动测试与批改", "班级截止时间与学情"],
    },
] as const;

export const ORGANIZATION_PLANS = [
    {
        name: "组织标准",
        tagline: "标准教学功能，组织统一付费。",
        features: ["席位与期限按合同约定", "组织管理员可查成员与订阅", "在线申请增购席位与开票", "平台协助调整成员与角色"],
    },
    {
        name: "组织专业",
        tagline: "目前教学功能和组织工作台与组织标准相同。",
        features: ["席位与期限按合同约定", "组织管理员可查成员与订阅", "在线申请增购席位与开票", "平台协助调整成员与角色"],
    },
] as const;
