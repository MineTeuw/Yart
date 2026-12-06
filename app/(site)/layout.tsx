import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import AnnouncementBar from "@/components/AnnouncementBar";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AnnouncementBar />
      <SiteNav />
      <main>{children}</main>
      <SiteFooter />
    </>
  );
}
