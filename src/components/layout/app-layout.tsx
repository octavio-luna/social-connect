import Link from 'next/link';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Menu, MessagesSquare } from 'lucide-react';
import { NavMenu } from '@/components/layout/nav-menu';
import { UserNav } from '@/components/layout/user-nav';

export function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen w-full md:grid-cols-[220px_1fr] lg:grid-cols-[280px_1fr]">
      <div className="hidden border-r bg-card md:block">
        <div className="flex h-full max-h-screen flex-col gap-2">
          <div className="flex h-14 items-center border-b px-4 lg:h-[60px] lg:px-6">
            <Link href="/dashboard" className="flex items-center gap-2 font-semibold">
              <MessagesSquare className="h-6 w-6 text-primary" />
              <span className="">Social Connect</span>
            </Link>
          </div>
          <div className="flex-1 overflow-y-auto">
            <NavMenu />
          </div>
        </div>
      </div>
      <div className="flex flex-col">
        <header className="flex h-14 items-center gap-4 border-b bg-card px-4 lg:h-[60px] lg:px-6">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="shrink-0 md:hidden">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Toggle navigation menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex flex-col p-0">
              <div className="flex h-14 items-center border-b px-4">
                 <Link href="/dashboard" className="flex items-center gap-2 font-semibold">
                    <MessagesSquare className="h-6 w-6 text-primary" />
                    <span className="">Social Connect</span>
                  </Link>
              </div>
              <div className="flex-1 py-4 overflow-y-auto">
                <NavMenu />
              </div>
            </SheetContent>
          </Sheet>
          <div className="w-full flex-1">
            {/* Can be used for a global search bar in the future */}
          </div>
          <UserNav />
        </header>
        <div className="flex flex-1 flex-col h-full bg-background overflow-auto">
          <main className="flex-1 p-4 md:p-6">
           {children}
          </main>
        </div>
      </div>
    </div>
  );
}
