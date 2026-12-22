/*
 * `next/cache` for scripts, where there is no cache to set (races.mts swaps it in): notes each
 * lifetime the data layer asks for, so the script can tell final data from data it would recheck
 */
const lifetimes = [];
module.exports = { cacheLife: profile => lifetimes.push(profile), cacheTag: () => {}, lifetimes };
