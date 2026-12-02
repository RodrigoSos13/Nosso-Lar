import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export default function Image({ fill, ...props }: ComponentProps<"img"> & { fill?: boolean }) {
  return (
    <img
      {...props}
      className={cn(props.className, fill && "media-fill")}
      decoding={props.decoding ?? "async"}
      alt={props.alt ?? ""}
    />
  );
}
