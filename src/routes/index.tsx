import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowRightIcon,
  CheckIcon,
  FlameIcon,
  LayersIcon,
  PersonStandingIcon,
  PlusIcon,
  ShirtIcon,
  UserRoundIcon,
} from 'lucide-react'
import { costumesQuery, portraitsQuery, posesQuery } from '@/api/gallery'
import { PageHeader } from '@/components/common/PageHeader'
import { StatCard } from '@/components/common/StatCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useStudio } from '@/store/studioStore'
import { referenceImageUrl } from '@/lib/recipeImages'
import { costumeName, formatNumber, portraitStyle, portraitTitle, t } from '@/i18n'

export const Route = createFileRoute('/')({
  staticData: { title: '图库总览' },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(posesQuery),
      context.queryClient.ensureQueryData(costumesQuery),
      context.queryClient.ensureQueryData(portraitsQuery),
    ]),
  pendingComponent: () => <Skeleton className="h-[520px] rounded-[22px]" />,
  component: DashboardPage,
})

function DashboardPage() {
  const { data: posesData } = useSuspenseQuery(posesQuery)
  const { data: costumes } = useSuspenseQuery(costumesQuery)
  const { data: portraits } = useSuspenseQuery(portraitsQuery)
  const { recipe, togglePortrait } = useStudio()

  const topPortraits = portraits.filter((p) => p.热门).slice(0, 10)
  const totalImages = posesData.items.length + costumes.length + portraits.length

  return (
    <>
      <PageHeader title={t('电商服装生图工作台')} />
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-5">
        <p className="max-w-xl text-sm text-muted-foreground">{t('上传自有服装商品图，搭配人像和姿势参考，生成商品上身图。')}</p>
        <Button asChild>
          <Link to="/studio">{t('开始服装生图')}<ArrowRightIcon /></Link>
        </Button>
      </section>

      {/* 核心数据指标卡片 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          title={t('总参考图')}
          value={formatNumber(totalImages)}
          icon={<LayersIcon />}
        />
        <StatCard
          title={t('动作姿势 (Pose)')}
          value={t('{n} 组', { n: posesData.groups.length })}
          icon={<PersonStandingIcon />}
          desc={t('{n} 张 · 人台/深度', { n: posesData.items.length })}
        />
        <StatCard
          title={t('服装穿搭 (Costume)')}
          value={t('{n} 套', { n: formatNumber(costumes.length) })}
          icon={<ShirtIcon />}
          desc={t('历代服饰 · 多视角')}
        />
        <StatCard
          title={t('人像颜值 (Portrait)')}
          value={t('{n} 张', { n: formatNumber(portraits.length) })}
          icon={<UserRoundIcon />}
          desc={t('CC0 正脸参考')}
        />
      </div>

      {/* 三大核心图库入口卡片 */}
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        <Link
          to="/poses"
          className="group flex flex-col justify-between rounded-[20px] bg-muted p-4 transition hover:bg-muted/70"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{t('🕺 动作姿势库')}</h2>
            <Badge variant="secondary">{formatNumber(posesData.items.length)}</Badge>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {posesData.groups.slice(0, 4).map((g) => (
              <img
                key={g.key}
                src={`/${g.order[0].缩略图}`}
                alt={g.name}
                loading="lazy"
                className="aspect-3/4 w-full rounded-lg bg-background object-cover"
              />
            ))}
          </div>
        </Link>

        <Link
          to="/costumes"
          className="group flex flex-col justify-between rounded-[20px] bg-muted p-4 transition hover:bg-muted/70"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{t('👗 服装穿搭库')}</h2>
            <Badge variant="secondary">{costumes.length.toLocaleString('zh-CN')}</Badge>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {costumes.slice(0, 4).map((c) => (
              <img
                key={c.id}
                src={referenceImageUrl(c.缩略图)}
                alt={costumeName(c)}
                loading="lazy"
                className="aspect-3/4 w-full rounded-lg bg-background object-cover"
              />
            ))}
          </div>
        </Link>

        <Link
          to="/portraits"
          className="group flex flex-col justify-between rounded-[20px] bg-muted p-4 transition hover:bg-muted/70"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{t('👤 人像颜值库')}</h2>
            <Badge variant="secondary">{formatNumber(portraits.length)}</Badge>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {portraits.slice(0, 4).map((p) => (
              <img
                key={p.id}
                src={`/${p.缩略图}`}
                alt={portraitTitle(p)}
                loading="lazy"
                className="aspect-3/4 w-full rounded-lg bg-background object-cover"
              />
            ))}
          </div>
        </Link>
      </div>

      {/* 热门人像 Top10 速选区 */}
      <section className="rounded-[20px] bg-muted p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold sm:text-base">
            <FlameIcon className="size-4 text-orange-500" />
            {t('热门人像 Top 10')}
          </h2>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/portraits">
              {t('全部')}
              <ArrowRightIcon className="size-3.5" />
            </Link>
          </Button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5 lg:grid-cols-10">
          {topPortraits.map((item, idx) => {
            const picked = recipe.portrait?.id === item.id
            return (
              <div
                key={item.id}
                onClick={() => togglePortrait(item)}
                className="group relative cursor-pointer overflow-hidden rounded-xl bg-background transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative aspect-4/5 overflow-hidden">
                  <img
                    src={`/${item.缩略图}`}
                    alt={portraitTitle(item)}
                    loading="lazy"
                    className="h-full w-full object-cover transition group-hover:scale-105"
                  />
                  <span className="absolute top-1.5 left-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    #{idx + 1}
                  </span>
                  <span
                    className={`absolute right-1.5 bottom-1.5 flex size-6 items-center justify-center rounded-full text-white shadow ${
                      picked ? 'bg-emerald-600' : 'bg-black/65 group-hover:bg-primary'
                    }`}
                  >
                    {picked ? <CheckIcon className="size-3.5" /> : <PlusIcon className="size-3.5" />}
                  </span>
                </div>
                <div className="p-1.5">
                  <div className="truncate text-[11px] font-medium">{portraitStyle(item)}</div>
                </div>
              </div>
            )
          })}
        </div>
      </section>

    </>
  )
}
