import React from "react";
import { InformationCircleIcon } from "@heroicons/react/24/outline";
import { ResolutionData } from "../App";
import Icon from "./Icon";

type Props = {
  videoResolutions: Map<string, ResolutionData>;
};

const clampPercent = (value: unknown): number => {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(100, Math.max(0, Math.trunc(num)));
};

const Table: React.FC<Props> = (props) => {
  const entries = Array.from(props.videoResolutions.entries());
  const total = entries.length;
  const doneCount = entries.filter(([, v]) => v.status === "Done").length;
  const failedCount = entries.filter(([, v]) => v.status === "Failed").length;
  const overallPercent =
    total > 0
      ? Math.round(
          entries.reduce(
            (sum, [, v]) =>
              sum + (v.status === "Done" ? 100 : clampPercent(v.progress)),
            0
          ) / total
        )
      : 0;

  return (
    <div className="relative w-[90%] max-w-5xl overflow-x-auto mx-auto">
      <div className="mb-3 flex items-start gap-2.5 rounded-lg border border-purple-500/40 bg-gray-800/70 px-3.5 py-2.5 text-xs text-gray-200">
        <InformationCircleIcon className="w-4 h-4 shrink-0 text-purple-300 mt-0.5" />
        <p className="leading-relaxed">
          <span className="font-semibold text-white">Heads up:</span> Download
          links are only active for{" "}
          <span className="font-semibold text-white">1 hour</span> after each
          resolution finishes. Refreshing, closing this tab, or going back will
          clear your progress and links.
        </p>
      </div>

      <div className="mb-3 px-1">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 text-xs text-gray-300">
          <span>
            Overall Progress: {doneCount} of {total} ready
            {failedCount > 0 ? ` (${failedCount} failed)` : ""}
          </span>
          <span className="font-semibold text-white tabular-nums">
            {overallPercent}%
          </span>
        </div>
        <div className="w-full h-2 bg-gray-800/80 border border-gray-600 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-purple-700 via-blue-700 to-red-700 transition-all duration-300"
            style={{ width: `${overallPercent}%` }}
          />
        </div>
      </div>

      <table className="w-full border-collapse rounded-xl overflow-hidden bg-gradient-to-r from-purple-700 via-blue-900 to-red-700 shadow-lg">
        <thead>
          <tr className="text-white text-[0.9rem] bg-gray-800/60 border-b border-gray-600">
            <th className="p-3">Quality</th>
            <th className="p-3">Status</th>
            <th className="p-3">Progress</th>
            <th className="p-3">Link</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([key, value]) => {
            const pct =
              value.status === "Done" ? 100 : clampPercent(value.progress);
            const isFinished =
              value.status === "Done" || value.status === "Failed";

            return (
              <tr
                className="bg-gray-800/50 hover:bg-gray-700/50 border-b border-gray-600"
                key={key}
              >
                <td className="p-3 border-r border-gray-600 text-center">
                  <p>{key}</p>
                </td>
                <td className="p-3 border-r border-gray-600">
                  <div className="flex justify-center items-center">
                    <div className="w-fit custom-bg animate-border border overflow-hidden">
                      <p className="bg-[#0B0616] px-6 py-1 rounded-4xl text-[0.65rem] text-white">
                        {value.status}
                      </p>
                    </div>
                  </div>
                </td>

                <td className="p-3 border-r border-gray-600">
                  <div className="flex justify-center items-center gap-3">
                    <div className="relative w-fit shrink-0">
                      <div
                        className={`loader w-8 h-8 ${
                          isFinished ? "[animation:none]" : ""
                        }`}
                      >
                        <span></span>
                        <span></span>
                        <span></span>
                        <span></span>
                      </div>
                      <p className="absolute inset-0 flex items-center justify-center text-[0.6rem] text-white font-semibold">
                        {pct}%
                      </p>
                    </div>
                    <div className="hidden sm:block w-24 h-1.5 bg-[#0B0616]/80 border border-gray-600 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-purple-600 via-blue-600 to-red-600 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </td>

                <td className="p-3 border-r border-gray-600">
                  <div className="flex justify-center items-center">
                    {value.status === "Done" && value.url?.length > 0 ? (
                      <a
                        href={value.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="relative inline-flex items-center gap-1 text-white hover:text-indigo-200 text-xs"
                        title="Open / download video"
                      >
                        <Icon name="link" className="w-4 h-4 text-white" />
                      </a>
                    ) : value.status === "Failed" ? (
                      <span className="text-xs text-red-300">Failed</span>
                    ) : (
                      "N/A"
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default Table;
