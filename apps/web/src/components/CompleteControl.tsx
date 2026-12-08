import { t, type Lang } from "@/lib/i18n";
import { Button } from "./ui/Button";
import { Icon } from "./sidebar/parts";
import { CompleteButton } from "./CompleteButton";

interface Props {
  lang: Lang;
  slug: string;
  signedIn: boolean;
  completed: boolean;
}

export function CompleteControl({ lang, slug, signedIn, completed }: Props) {
  if (!signedIn) {
    // Only the free lesson is readable signed out, so this is an invitation to sign up.
    return (
      <Button variant="primary" href={`/register?next=${encodeURIComponent(`/learn/${slug}`)}`}>
        {t(lang, "lesson.signUpToSave")}
      </Button>
    );
  }
  if (completed) {
    return (
      <p className="inline-flex items-center gap-2 text-sm font-medium text-accent-text">
        <Icon name="check" className="size-4" />
        {t(lang, "lesson.completed")}
      </p>
    );
  }
  return <CompleteButton lang={lang} slug={slug} />;
}
