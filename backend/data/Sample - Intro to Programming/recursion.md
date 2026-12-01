# Recursion

A recursive function is a function that calls itself to solve a smaller version of the same problem.

## The two parts every recursive function needs

**Base case.** The simplest input, answered directly without another recursive call. Without a base case (or if the base case can never be reached) the function calls itself forever and Python raises a RecursionError.

**Recursive case.** The function calls itself on a smaller input and combines that result with a little extra work. Each call must move closer to the base case.

## Example: summing a list

```python
def total(nums):
    if not nums:              # base case: empty list
        return 0
    return nums[0] + total(nums[1:])   # recursive case
```

For total([2, 4, 6]) the calls go total([2,4,6]) -> total([4,6]) -> total([6]) -> total([]). The base case returns 0, then results are added on the way back up: 6, then 10, then 12.

## The call stack

Each call gets its own frame on the call stack holding its own local variables. A frame stays on the stack until its call returns. Deep recursion uses a lot of stack frames; Python's default limit is about 1000.

## Common mistakes

- Forgetting the base case.
- A recursive call that doesn't make the input smaller (for example calling f(n) inside f(n)).
- Ignoring the value returned by the recursive call instead of using it.

## Recursion versus loops

Any recursive function can be rewritten with a loop and an explicit stack. Recursion is often clearer for problems that are naturally self-similar, such as trees, nested lists and divide-and-conquer algorithms like merge sort.
