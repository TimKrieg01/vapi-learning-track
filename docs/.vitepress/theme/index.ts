import DefaultTheme from 'vitepress/theme'
import { onContentUpdated, type Theme } from 'vitepress'
import { defineComponent, h, nextTick, onMounted, onUnmounted } from 'vue'
import ChapterQuiz from './ChapterQuiz.vue'
import AssistantWalkthrough from './AssistantWalkthrough.vue'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './custom.css'

const Layout = defineComponent({
  setup() {
    let pendingRender = Promise.resolve()
    let sidebarSyncTimeout: number | undefined

    const syncActiveSidebarSection = () => {
      document.querySelectorAll('.VPSidebarItem.is-section-active').forEach((item) => {
        item.classList.remove('is-section-active')
      })

      const sidebarNav = document.querySelector('#VPSidebarNav')
      sidebarNav?.classList.toggle(
        'has-scroll-selection',
        !!document.querySelector('.VPDocAsideOutline.has-outline'),
      )

      const activeOutlineLink = document.querySelector('.VPDocAsideOutline a.outline-link.active')
      const sectionLink =
        activeOutlineLink
          ?.closest('ul.nested')
          ?.closest('li')
          ?.querySelector(':scope > a.outline-link') ?? activeOutlineLink

      if (!sectionLink) return

      const activeSectionHref = new URL(sectionLink.getAttribute('href')!, window.location.href)
      const sidebarLinks = Array.from(
        document.querySelectorAll<HTMLAnchorElement>('#VPSidebarNav .VPSidebarItem > .item > .link'),
      )
      const activeSidebarLink = sidebarLinks.find((link) => {
        const href = new URL(link.href)
        return href.pathname === activeSectionHref.pathname && href.hash === activeSectionHref.hash
      })

      activeSidebarLink?.closest('.VPSidebarItem')?.classList.add('is-section-active')
    }

    const scheduleSidebarSync = () => {
      window.clearTimeout(sidebarSyncTimeout)
      sidebarSyncTimeout = window.setTimeout(syncActiveSidebarSection, 120)
    }

    const renderMermaid = async () => {
      await nextTick()

      const nodes = Array.from(document.querySelectorAll('pre.mermaid:not([data-processed])'))
      if (nodes.length === 0) return

      const { default: mermaid } = await import('mermaid')
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        theme: 'base',
        themeVariables: {
          darkMode: true,
          fontFamily: 'Geist Variable, system-ui, sans-serif',
          primaryColor: '#0d272a',
          primaryTextColor: '#fffaeb',
          primaryBorderColor: '#0bd8b6',
          lineColor: '#92b7b2',
          edgeLabelBackground: '#102129',
          secondaryColor: '#102129',
          tertiaryColor: '#000714',
        },
      })

      await mermaid.run({ nodes })
    }

    const renderAfterUpdate = () => {
      pendingRender = pendingRender
        .then(renderMermaid)
        .then(syncActiveSidebarSection)
        .catch((error) => console.error('Unable to render Mermaid diagrams', error))
    }

    onMounted(() => {
      renderAfterUpdate()
      window.addEventListener('scroll', scheduleSidebarSync, { passive: true })
      window.addEventListener('hashchange', scheduleSidebarSync)
    })
    onUnmounted(() => {
      window.removeEventListener('scroll', scheduleSidebarSync)
      window.removeEventListener('hashchange', scheduleSidebarSync)
      window.clearTimeout(sidebarSyncTimeout)
    })
    onContentUpdated(renderAfterUpdate)

    return () => h(DefaultTheme.Layout)
  },
})

export default {
  ...DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('ChapterQuiz', ChapterQuiz)
    app.component('AssistantWalkthrough', AssistantWalkthrough)
  },
} satisfies Theme
