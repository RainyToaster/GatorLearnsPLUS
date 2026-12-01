# Loops

## for loops

A for loop runs its body once for each item in a sequence.

```python
for name in ["Ana", "Ben"]:
    print("Hi", name)
```

range(start, stop, step) produces numbers from start up to but not including stop. range(5) gives 0, 1, 2, 3, 4.

## while loops

A while loop repeats as long as its condition is True. Something inside the loop must eventually make the condition False, or the loop never ends (an infinite loop).

```python
n = 10
while n > 0:
    n -= 3
```

## Accumulator pattern

To build up a result, start a variable before the loop and update it on each pass:

```python
count = 0
for word in words:
    if len(word) > 3:
        count += 1
```

## Off-by-one errors

The most common loop bug. Check the first and last values your loop actually visits. Remember that range stops before its stop value and that list indexes run from 0 to len(list) - 1.

## break and continue

break leaves the loop immediately. continue skips the rest of the current pass and goes to the next one.

## Nested loops

A loop inside a loop runs the inner loop completely for every pass of the outer loop. Two nested loops over n items do about n * n steps.
