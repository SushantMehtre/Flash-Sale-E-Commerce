"""Mock order email worker. No external messages are sent."""
import os
import redis

queue = redis.Redis.from_url(os.environ["REDIS_URL"], decode_responses=True)
while True:
    _, order = queue.brpop("confirmations")
    print("Mock confirmation for order", order, flush=True)
