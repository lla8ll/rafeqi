import { Component } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { TriangleAlert } from 'lucide-react'
import { Card, Button } from './ui.jsx'
import { logError } from '../core/errorLog.js'

// حد خطأ لكل قسم: عطل في قسم واحد لا يعطّل التطبيق كله.
// يُصفَّر تلقائيًا عند تغيير المسار، وزر «إعادة المحاولة» يعيد عرض القسم.
class Boundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    logError({ module: this.props.moduleId, path: this.props.path, message: error?.message || error })
  }

  componentDidUpdate(prev) {
    if (prev.path !== this.props.path && this.state.failed) this.setState({ failed: false })
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="px-4 pt-10 pb-6 max-w-md mx-auto">
        <Card className="p-5 text-center">
          <span className="mx-auto mb-3 grid place-items-center size-12 rounded-2xl bg-amber-100 text-amber-700">
            <TriangleAlert size={24} />
          </span>
          <p className="font-extrabold mb-1">حدث خطأ في هذا القسم</p>
          <p className="text-sm text-ink/55 mb-4">بياناتك محفوظة، وبقية الأقسام تعمل. جرّب إعادة المحاولة، وإن تكرر الخطأ أخبرنا بما كنت تفعله.</p>
          <div className="flex gap-2 justify-center">
            <Button onClick={() => this.setState({ failed: false })}>إعادة المحاولة</Button>
            <Link to="/"><Button variant="soft">العودة للرئيسية</Button></Link>
          </div>
        </Card>
      </div>
    )
  }
}

export default function ModuleErrorBoundary({ moduleId, children }) {
  const { pathname } = useLocation()
  return <Boundary moduleId={moduleId} path={pathname}>{children}</Boundary>
}
