import DykkepediaLayout from "./(dykkepedia)/layout";
import DykkepediaNotFound from "./(dykkepedia)/not-found";

export { metadata } from "./(dykkepedia)/not-found";

/**
 * An address no route has. It is outside the route groups, so it puts the Dykkepedia page
 * (app/(dykkepedia)/not-found.tsx) in Dykkepedia's layout itself: the header, the feedback popover and the rest.
 */
export default function NotFound() {
  return (
    <DykkepediaLayout>
      <DykkepediaNotFound />
    </DykkepediaLayout>
  );
}
