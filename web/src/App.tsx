import { Layout } from "@astryxdesign/core/Layout";
import { Theme } from "@astryxdesign/core/theme";
import { defaultThemeSlug, themes } from "./astryx-themes";
import Dashboard from "./pages/Dashboard";
import { Disclaimer } from "./ui/Disclaimer";

// Stub until Task 2 defines the real AppParams.
export interface AppParams {
  embed: boolean;
}

export function App({ params }: { params: AppParams }) {
  return (
    <Theme theme={themes[defaultThemeSlug]}>
      <Layout height="fill" header={<Disclaimer />} content={<Dashboard embed={params.embed} />} />
    </Theme>
  );
}
