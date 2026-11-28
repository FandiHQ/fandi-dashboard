'use strict';
// Next dev produces ./F:/... entry requests when QA runs on C: but its existing
// read-only dependencies live on F:. Normalize only that invalid Windows form.
module.exports = function withCrossDriveEntries(original) {
    return {
        ...original,
        webpack(config, options) {
            const result = original.webpack ? original.webpack(config, options) : config;
            result.plugins.push(new options.webpack.NormalModuleReplacementPlugin(
                /^\.\/[A-Za-z]:[\\/]/,
                resource => { resource.request = resource.request.slice(2); },
            ));
            return result;
        },
    };
};
