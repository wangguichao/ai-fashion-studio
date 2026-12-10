import { createFileRoute, Link } from '@tanstack/react-router'
import { PageHeader } from '@/components/common/PageHeader'
import { t } from '@/i18n'

export const Route = createFileRoute('/guide')({
  staticData: { title: '使用指南' },
  component: GuidePage,
})

function GuidePage() {
  return (
    <>
      <PageHeader title={t('服装生图指南')} />
      <ol className="list-decimal space-y-4 rounded-2xl border bg-card p-6 pl-10 text-sm">
        <li>
          <Link to="/settings" className="font-medium text-primary underline">{t('API 接口配置')}</Link>
          <p className="mt-1 text-muted-foreground">{t('选择你的生图服务，填写 API 配置或连接本地 ComfyUI。')}</p>
        </li>
        <li>
          <Link to="/studio" className="font-medium text-primary underline">{t('AI 合成台')}</Link>
          <p className="mt-1 text-muted-foreground">{t('在服装槽上传自有商品图，可添加人像、姿势和面料细节参考。')}</p>
        </li>
        <li>
          <p>{t('选择「电商商品展示」画风，按需要补充镜头、背景和构图要求，然后生成。')}</p>
        </li>
      </ol>
      <p className="text-sm text-muted-foreground">
        {t('内置历代服饰来自 Shisei，正脸参考来自 CC0 人像图库。请对你上传的商品和人物素材取得必要授权。')}
      </p>
    </>
  )
}
